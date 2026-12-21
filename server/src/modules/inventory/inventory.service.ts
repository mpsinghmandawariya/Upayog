import crypto from "crypto";
import { ClientSession, Types } from "mongoose";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/appError";
import { buildPaginationMeta } from "../../utils/pagination";
import { runInTransaction } from "../../utils/transaction";
import { recordAuditLog } from "../audit/audit.service";
import { BranchModel } from "../branches/branch.model";
import { ProductModel } from "./product.model";
import { StockBalanceModel } from "./stockBalance.model";
import { StockMovementModel, StockMovementType } from "./stockMovement.model";

export interface StockChangeInput {
  businessId: string;
  branchId: string;
  productId: string;
  variantSku?: string;
  movementType: StockMovementType;
  quantityDeltaMilli: number;
  unitCostPaise?: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  actorUserId: string;
  allowNegativeStock: boolean;
  session?: ClientSession | null;
}

export async function applyStockDelta(input: StockChangeInput) {
  const variantSku = (input.variantSku || "DEFAULT").toUpperCase();
  const opts = input.session ? { session: input.session } : undefined;

  let balance = await StockBalanceModel.findOne(
    {
      businessId: input.businessId,
      branchId: input.branchId,
      productId: input.productId,
      variantSku
    },
    null,
    opts
  );

  if (!balance) {
    const [created] = await StockBalanceModel.create(
      [
        {
          businessId: input.businessId,
          branchId: input.branchId,
          productId: input.productId,
          variantSku,
          quantityMilli: 0,
          reservedMilli: 0
        }
      ],
      opts
    );
    balance = created ?? null;
  }

  if (!balance) {
    throw new Error("Failed to resolve stock balance record");
  }

  const nextQty = balance.quantityMilli + input.quantityDeltaMilli;
  if (!input.allowNegativeStock && nextQty < 0) {
    throw new BadRequestError(
      `Insufficient stock (available ${balance.quantityMilli / 1000}, requested ${Math.abs(input.quantityDeltaMilli) / 1000})`
    );
  }

  balance.quantityMilli = nextQty;
  await balance.save(opts);

  const [movement] = await StockMovementModel.create(
    [
      {
        businessId: input.businessId,
        branchId: input.branchId,
        productId: input.productId,
        variantSku,
        movementType: input.movementType,
        quantityDeltaMilli: input.quantityDeltaMilli,
        balanceAfterMilli: nextQty,
        unitCostPaise: input.unitCostPaise ?? 0,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        notes: input.notes,
        createdByUserId: input.actorUserId
      }
    ],
    opts
  );

  return { balance, movement };
}

export async function createProduct(
  businessId: string,
  actorUserId: string,
  allowNegativeStock: boolean,
  input: Record<string, unknown> & {
    name: string;
    sku: string;
    barcode?: string;
    openingStockMilli?: number;
    branchId?: string;
    purchasePricePaise: number;
    sellingPricePaise: number;
  }
) {
  const existingSku = await ProductModel.findOne({
    businessId,
    sku: input.sku.toUpperCase(),
    isDeleted: false
  });
  if (existingSku) {
    throw new ConflictError(`Product with SKU '${input.sku}' already exists`);
  }

  let targetBranchId = input.branchId;
  if (!targetBranchId) {
    const primary = await BranchModel.findOne({ businessId, isDeleted: false }).sort({
      isPrimary: -1
    });
    targetBranchId = primary?._id.toString();
  }

  const productCode = `PRD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const [product] = await ProductModel.create(
      [
        {
          ...input,
          businessId,
          productCode,
          sku: input.sku.toUpperCase(),
          imageUrl: input.imageUrl ? String(input.imageUrl) : undefined
        }
      ],
      opts
    );

    if (!product) {
      throw new Error("Failed to create product");
    }

    if ((input.openingStockMilli ?? 0) > 0 && targetBranchId) {
      await applyStockDelta({
        businessId,
        branchId: targetBranchId,
        productId: product._id.toString(),
        movementType: "OPENING",
        quantityDeltaMilli: input.openingStockMilli!,
        unitCostPaise: input.purchasePricePaise,
        referenceType: "Product",
        referenceId: product._id.toString(),
        notes: "Opening stock",
        actorUserId,
        allowNegativeStock,
        session
      });
    }

    return product;
  });
}

export async function listProducts(
  businessId: string,
  params: { page: number; limit: number; search?: string; categoryId?: string; barcode?: string }
) {
  const filter: Record<string, unknown> = { businessId, isDeleted: false };
  if (params.categoryId) {
    filter.categoryId = params.categoryId;
  }
  if (params.barcode) {
    filter.barcode = params.barcode;
  }
  if (params.search) {
    filter.$or = [
      { name: { $regex: params.search, $options: "i" } },
      { sku: { $regex: params.search, $options: "i" } },
      { barcode: { $regex: params.search, $options: "i" } },
      { productCode: { $regex: params.search, $options: "i" } }
    ];
  }

  const [total, products] = await Promise.all([
    ProductModel.countDocuments(filter),
    ProductModel.find(filter)
      .populate("categoryId", "name")
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
  ]);

  const productIds = products.map((p) => p._id);
  const balances = await StockBalanceModel.aggregate([
    {
      $match: {
        businessId: new Types.ObjectId(businessId),
        productId: { $in: productIds }
      }
    },
    {
      $group: {
        _id: "$productId",
        totalQuantityMilli: { $sum: "$quantityMilli" }
      }
    }
  ]);

  const balanceMap = new Map<string, number>();
  for (const b of balances) {
    balanceMap.set(String(b._id), Number(b.totalQuantityMilli));
  }

  const items = products.map((p) => ({
    ...p.toObject(),
    totalStockMilli: balanceMap.get(p._id.toString()) ?? 0
  }));

  return {
    products: items,
    meta: buildPaginationMeta(params.page, params.limit, total)
  };
}

export async function adjustStock(
  businessId: string,
  actorUserId: string,
  allowNegativeStock: boolean,
  input: {
    branchId: string;
    productId: string;
    variantSku: string;
    direction: "IN" | "OUT";
    quantityMilli: number;
    unitCostPaise: number;
    notes?: string;
  }
) {
  const [branch, product] = await Promise.all([
    BranchModel.findOne({ _id: input.branchId, businessId, isDeleted: false }),
    ProductModel.findOne({ _id: input.productId, businessId, isDeleted: false })
  ]);
  if (!branch) throw new NotFoundError("Branch not found in this business");
  if (!product) throw new NotFoundError("Product not found in this business");

  const delta = input.direction === "IN" ? input.quantityMilli : -input.quantityMilli;
  const movementType: StockMovementType =
    input.direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";

  return runInTransaction(async (session) => {
    const res = await applyStockDelta({
      businessId,
      branchId: input.branchId,
      productId: input.productId,
      variantSku: input.variantSku,
      movementType,
      quantityDeltaMilli: delta,
      unitCostPaise: input.unitCostPaise || product.purchasePricePaise,
      referenceType: "StockAdjustment",
      notes: input.notes,
      actorUserId,
      allowNegativeStock,
      session
    });

    await recordAuditLog({
      businessId,
      actorUserId,
      action: "STOCK_ADJUSTED",
      resourceType: "Product",
      resourceId: product._id.toString(),
      metadata: {
        branchId: input.branchId,
        direction: input.direction,
        quantityMilli: input.quantityMilli
      },
      session
    });

    return res;
  });
}

export async function transferStock(
  businessId: string,
  actorUserId: string,
  allowNegativeStock: boolean,
  input: {
    fromBranchId: string;
    toBranchId: string;
    productId: string;
    variantSku: string;
    quantityMilli: number;
    notes?: string;
  }
) {
  if (input.fromBranchId === input.toBranchId) {
    throw new BadRequestError("Source and destination branches must be different");
  }

  const [fromBranch, toBranch, product] = await Promise.all([
    BranchModel.findOne({ _id: input.fromBranchId, businessId, isDeleted: false }),
    BranchModel.findOne({ _id: input.toBranchId, businessId, isDeleted: false }),
    ProductModel.findOne({ _id: input.productId, businessId, isDeleted: false })
  ]);

  if (!fromBranch || !toBranch) throw new NotFoundError("Source or destination branch not found");
  if (!product) throw new NotFoundError("Product not found");

  const transferRef = `TRF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  return runInTransaction(async (session) => {
    const outRes = await applyStockDelta({
      businessId,
      branchId: input.fromBranchId,
      productId: input.productId,
      variantSku: input.variantSku,
      movementType: "TRANSFER_OUT",
      quantityDeltaMilli: -input.quantityMilli,
      unitCostPaise: product.purchasePricePaise,
      referenceType: "StockTransfer",
      referenceId: transferRef,
      notes: input.notes ?? `Transfer to ${toBranch.name}`,
      actorUserId,
      allowNegativeStock,
      session
    });

    const inRes = await applyStockDelta({
      businessId,
      branchId: input.toBranchId,
      productId: input.productId,
      variantSku: input.variantSku,
      movementType: "TRANSFER_IN",
      quantityDeltaMilli: input.quantityMilli,
      unitCostPaise: product.purchasePricePaise,
      referenceType: "StockTransfer",
      referenceId: transferRef,
      notes: input.notes ?? `Transfer from ${fromBranch.name}`,
      actorUserId,
      allowNegativeStock,
      session
    });

    return {
      transferRef,
      fromBalance: outRes.balance,
      toBalance: inRes.balance
    };
  });
}

export async function getLowStockAlerts(businessId: string) {
  const products = await ProductModel.find({
    businessId,
    isDeleted: false,
    isActive: true
  });

  const balances = await StockBalanceModel.aggregate([
    { $match: { businessId: new Types.ObjectId(businessId) } },
    { $group: { _id: "$productId", totalMilli: { $sum: "$quantityMilli" } } }
  ]);
  const balanceMap = new Map<string, number>();
  for (const row of balances) {
    balanceMap.set(String(row._id), Number(row.totalMilli));
  }

  return products
    .map((p) => ({
      productId: p._id.toString(),
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      minStockMilli: p.minStockMilli,
      currentStockMilli: balanceMap.get(p._id.toString()) ?? 0
    }))
    .filter((item) => item.currentStockMilli <= item.minStockMilli);
}

export async function getInventoryValuation(businessId: string) {
  const balances = await StockBalanceModel.find({ businessId }).populate(
    "productId",
    "name sku purchasePricePaise sellingPricePaise isDeleted"
  );

  let totalCostPaise = 0;
  let totalRetailValuePaise = 0;
  let totalItemsCount = 0;

  for (const bal of balances) {
    const prod = bal.productId as unknown as {
      purchasePricePaise: number;
      sellingPricePaise: number;
      isDeleted: boolean;
    } | null;
    if (!prod || prod.isDeleted || bal.quantityMilli <= 0) {
      continue;
    }
    totalItemsCount += 1;
    totalCostPaise += Math.round((prod.purchasePricePaise * bal.quantityMilli) / 1000);
    totalRetailValuePaise += Math.round((prod.sellingPricePaise * bal.quantityMilli) / 1000);
  }

  return {
    totalCostPaise,
    totalRetailValuePaise,
    estimatedMarginPaise: totalRetailValuePaise - totalCostPaise,
    trackedBalanceRows: totalItemsCount
  };
}


