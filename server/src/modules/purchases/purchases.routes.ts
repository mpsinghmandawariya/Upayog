import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { computeGstSplit, computeMilliQtyTotal } from "../../utils/money";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { runInTransaction } from "../../utils/transaction";
import { postBalancedJournalEntry } from "../accounting/accounting.service";
import { TaxRecordModel } from "../accounting/expenseAndTax.model";
import { BranchModel } from "../branches/branch.model";
import { applyStockDelta } from "../inventory/inventory.service";
import { ProductModel } from "../inventory/product.model";
import { recordPaymentRecord } from "../payments/payments.service";
import { SupplierModel } from "../suppliers/supplier.model";
import { IPurchaseLine, PurchaseModel } from "./purchase.model";

const createPurchaseSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  supplierId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  supplierInvoiceNumber: z.string().trim().max(80).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        variantSku: z.string().trim().optional(),
        quantityMilli: z.coerce.number().int().positive(),
        purchasePricePaise: z.coerce.number().int().min(0).optional(),
        discountPaise: z.coerce.number().int().min(0).default(0)
      })
    )
    .min(1),
  paymentMode: z.enum(PAYMENT_MODES).default("BANK_TRANSFER"),
  paidPaise: z.coerce.number().int().min(0).default(0)
});

const returnPurchaseSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        variantSku: z.string().trim().optional(),
        quantityMilli: z.coerce.number().int().positive()
      })
    )
    .min(1),
  reason: z.string().trim().min(2).max(300)
});

const purchaseIdParamsSchema = z.object({
  purchaseId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const purchasesRouter = Router();
purchasesRouter.use(requireAuth, requireTenant);

purchasesRouter.get(
  "/",
  requirePermission("purchases:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const filter = { businessId: req.tenant!.businessId };

    const [total, purchases] = await Promise.all([
      PurchaseModel.countDocuments(filter),
      PurchaseModel.find(filter)
        .sort({ purchaseDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Purchases retrieved",
      { purchases },
      buildPaginationMeta(page, limit, total)
    );
  })
);

purchasesRouter.post(
  "/",
  requirePermission("purchases:create"),
  validateRequest({ body: createPurchaseSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createPurchaseSchema>;
    const businessId = req.tenant!.businessId;

    const purchase = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const supplier = await SupplierModel.findOne(
        { _id: body.supplierId, businessId, isDeleted: false },
        null,
        opts
      );
      if (!supplier) throw new NotFoundError("Supplier not found in this business");

      const branch = body.branchId
        ? await BranchModel.findOne(
            { _id: body.branchId, businessId, isDeleted: false },
            null,
            opts
          )
        : await BranchModel.findOne({ businessId, isDeleted: false }, null, opts).sort({
            isPrimary: -1
          });
      if (!branch) throw new NotFoundError("Branch not found in this business");

      const supplierState = supplier.state || req.tenant!.businessState;
      const isInterState =
        supplierState.trim().toLowerCase() !== req.tenant!.businessState.trim().toLowerCase();

      const lineSnapshots: IPurchaseLine[] = [];
      let taxablePaise = 0;
      let cgstPaise = 0;
      let sgstPaise = 0;
      let igstPaise = 0;

      for (const reqItem of body.items) {
        const product = await ProductModel.findOne(
          { _id: reqItem.productId, businessId, isDeleted: false },
          null,
          opts
        );
        if (!product) throw new NotFoundError(`Product '${reqItem.productId}' not found`);

        const unitCost = reqItem.purchasePricePaise ?? product.purchasePricePaise;
        const gross = computeMilliQtyTotal(unitCost, reqItem.quantityMilli);
        if (reqItem.discountPaise > gross) {
          throw new BadRequestError(`Discount exceeds purchase amount for ${product.name}`);
        }
        const lineTaxable = gross - reqItem.discountPaise;
        const gstRateBps = req.tenant!.gstEnabled ? product.gstRateBps : 0;
        const tax = computeGstSplit(lineTaxable, gstRateBps, isInterState);

        taxablePaise += tax.taxablePaise;
        cgstPaise += tax.cgstPaise;
        sgstPaise += tax.sgstPaise;
        igstPaise += tax.igstPaise;

        lineSnapshots.push({
          productId: product._id,
          sku: product.sku,
          variantSku: (reqItem.variantSku || "DEFAULT").toUpperCase(),
          productName: product.name,
          hsnCode: product.hsnCode,
          unit: product.unit,
          quantityMilli: reqItem.quantityMilli,
          purchasePricePaise: unitCost,
          discountPaise: reqItem.discountPaise,
          taxablePaise: tax.taxablePaise,
          gstRateBps,
          cgstPaise: tax.cgstPaise,
          sgstPaise: tax.sgstPaise,
          igstPaise: tax.igstPaise,
          lineTotalPaise: tax.grandTotalPaise
        });
      }

      const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
      const grandTotalPaise = taxablePaise + totalTaxPaise;
      if (body.paidPaise > grandTotalPaise) {
        throw new BadRequestError("Paid amount cannot exceed purchase grand total");
      }

      const duePaise = grandTotalPaise - body.paidPaise;
      const status = duePaise === 0 ? "PAID" : body.paidPaise > 0 ? "PARTIAL" : "RECORDED";
      const purchaseNumber = `PUR-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`;

      const [created] = await PurchaseModel.create(
        [
          {
            businessId,
            branchId: branch._id,
            supplierId: supplier._id,
            supplierSnapshot: {
              name: supplier.name,
              mobile: supplier.mobile,
              gstin: supplier.gstin,
              state: supplierState
            },
            purchaseNumber,
            supplierInvoiceNumber: body.supplierInvoiceNumber,
            items: lineSnapshots,
            taxablePaise,
            cgstPaise,
            sgstPaise,
            igstPaise,
            totalTaxPaise,
            grandTotalPaise,
            paidPaise: body.paidPaise,
            duePaise,
            isInterState,
            paymentMode: body.paymentMode,
            status,
            createdByUserId: req.authUser!.id
          }
        ],
        opts
      );

      for (const line of lineSnapshots) {
        await applyStockDelta({
          businessId,
          branchId: branch._id.toString(),
          productId: line.productId.toString(),
          variantSku: line.variantSku,
          movementType: "PURCHASE",
          quantityDeltaMilli: line.quantityMilli,
          unitCostPaise: line.purchasePricePaise,
          referenceType: "Purchase",
          referenceId: created!._id.toString(),
          notes: `Purchase ${purchaseNumber}`,
          actorUserId: req.authUser!.id,
          allowNegativeStock: req.tenant!.allowNegativeStock,
          session
        });
      }

      if (duePaise > 0) {
        supplier.outstandingPaise += duePaise;
        await supplier.save(opts);
      }

      if (body.paidPaise > 0) {
        await recordPaymentRecord({
          businessId,
          direction: "OUTBOUND",
          referenceType: "PURCHASE",
          referenceId: created!._id.toString(),
          partyType: "SUPPLIER",
          partyId: supplier._id.toString(),
          amountPaise: body.paidPaise,
          paymentMode: body.paymentMode,
          notes: `Purchase ${purchaseNumber}`,
          receivedByUserId: req.authUser!.id,
          session
        });
      }

      if (req.tenant!.gstEnabled && (totalTaxPaise > 0 || taxablePaise > 0)) {
        await TaxRecordModel.create(
          [
            {
              businessId,
              sourceType: "PURCHASE",
              sourceId: created!._id.toString(),
              documentNumber: purchaseNumber,
              partyGstin: supplier.gstin,
              taxDirection: "INPUT",
              hsnCode: lineSnapshots[0]?.hsnCode,
              taxablePaise,
              cgstPaise,
              sgstPaise,
              igstPaise,
              totalTaxPaise,
              documentDate: created!.purchaseDate
            }
          ],
          opts
        );
      }

      const debitLines = [{ accountCode: "5000", debitPaise: taxablePaise }];
      if (totalTaxPaise > 0) {
        debitLines.push({ accountCode: "1300", debitPaise: totalTaxPaise });
      }
      const creditLines: Array<{ accountCode: string; creditPaise: number }> = [];
      if (body.paidPaise > 0) {
        creditLines.push({
          accountCode: body.paymentMode === "CASH" ? "1000" : "1010",
          creditPaise: body.paidPaise
        });
      }
      if (duePaise > 0) {
        creditLines.push({ accountCode: "2000", creditPaise: duePaise });
      }

      await postBalancedJournalEntry({
        businessId,
        entryDate: created!.purchaseDate,
        referenceType: "PURCHASE",
        referenceId: created!._id.toString(),
        narration: `Purchase ${purchaseNumber} from ${supplier.name}`,
        createdByUserId: req.authUser!.id,
        lines: [...debitLines, ...creditLines],
        session
      });

      return created;
    });

    return sendSuccess(res, 201, "Purchase recorded", { purchase });
  })
);

purchasesRouter.post(
  "/:purchaseId/return",
  requirePermission("purchases:return"),
  validateRequest({ params: purchaseIdParamsSchema, body: returnPurchaseSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const businessId = req.tenant!.businessId;
    const body = req.body as z.infer<typeof returnPurchaseSchema>;

    const result = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const purchase = await PurchaseModel.findOne(
        { _id: req.params.purchaseId, businessId },
        null,
        opts
      );
      if (!purchase) throw new NotFoundError("Purchase record not found");

      let returnTotalPaise = 0;
      let returnTaxablePaise = 0;
      let returnCgst = 0;
      let returnSgst = 0;
      let returnIgst = 0;

      for (const rItem of body.items) {
        const variantSku = (rItem.variantSku || "DEFAULT").toUpperCase();
        const orig = purchase.items.find(
          (li) => li.productId.toString() === rItem.productId && li.variantSku === variantSku
        );
        if (!orig) throw new BadRequestError("Item not found on original purchase");
        if (rItem.quantityMilli > orig.quantityMilli) {
          throw new BadRequestError("Return quantity exceeds purchased quantity");
        }

        const ratio = rItem.quantityMilli / orig.quantityMilli;
        returnTotalPaise += Math.round(orig.lineTotalPaise * ratio);
        returnTaxablePaise += Math.round(orig.taxablePaise * ratio);
        returnCgst += Math.round(orig.cgstPaise * ratio);
        returnSgst += Math.round(orig.sgstPaise * ratio);
        returnIgst += Math.round(orig.igstPaise * ratio);

        await applyStockDelta({
          businessId,
          branchId: purchase.branchId.toString(),
          productId: orig.productId.toString(),
          variantSku,
          movementType: "PURCHASE_RETURN",
          quantityDeltaMilli: -rItem.quantityMilli,
          unitCostPaise: orig.purchasePricePaise,
          referenceType: "PurchaseReturn",
          referenceId: purchase._id.toString(),
          notes: body.reason,
          actorUserId: req.authUser!.id,
          allowNegativeStock: req.tenant!.allowNegativeStock,
          session
        });
      }

      purchase.status = "RETURNED";
      await purchase.save(opts);

      await SupplierModel.updateOne(
        { _id: purchase.supplierId },
        { $inc: { outstandingPaise: -Math.min(purchase.duePaise, returnTotalPaise) } },
        opts
      );

      const totalReturnTax = returnCgst + returnSgst + returnIgst;
      if (totalReturnTax > 0) {
        await TaxRecordModel.create(
          [
            {
              businessId,
              sourceType: "DEBIT_NOTE",
              sourceId: purchase._id.toString(),
              documentNumber: `DN-${purchase.purchaseNumber}`,
              partyGstin: purchase.supplierSnapshot.gstin,
              taxDirection: "INPUT",
              taxablePaise: -returnTaxablePaise,
              cgstPaise: -returnCgst,
              sgstPaise: -returnSgst,
              igstPaise: -returnIgst,
              totalTaxPaise: -totalReturnTax,
              documentDate: new Date()
            }
          ],
          opts
        );
      }

      return { purchase, returnTotalPaise };
    });

    return sendSuccess(res, 200, "Purchase return processed", result);
  })
);

export { purchasesRouter };
