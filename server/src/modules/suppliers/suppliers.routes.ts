import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { buildSafeSearchRegex } from "../../utils/regex";
import { normalizeMobile } from "../auth/auth.service";
import { PaymentModel } from "../payments/payment.model";
import { PurchaseModel } from "../purchases/purchase.model";
import { SupplierModel } from "./supplier.model";

const createSupplierSchema = z.object({
  name: z.string().trim().min(2).max(140),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  gstin: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{15}$/)
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/).optional().or(z.literal("")),
  productsSupplied: z.array(z.string().trim()).default([]),
  notes: z.string().trim().max(500).optional()
});

const updateSupplierSchema = createSupplierSchema.partial();

const supplierIdParamsSchema = z.object({
  supplierId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const suppliersRouter = Router();
suppliersRouter.use(requireAuth, requireTenant);

suppliersRouter.get(
  "/",
  requirePermission("suppliers:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = req.query.search ? String(req.query.search).trim() : "";

    const filter: Record<string, unknown> = {
      businessId: req.tenant!.businessId,
      isDeleted: false
    };
    if (search) {
      const pattern = buildSafeSearchRegex(search);
      filter.$or = [
        { name: pattern },
        { mobile: pattern },
        { supplierCode: pattern }
      ];
    }

    const [total, suppliers] = await Promise.all([
      SupplierModel.countDocuments(filter),
      SupplierModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Suppliers retrieved",
      { suppliers },
      buildPaginationMeta(page, limit, total)
    );
  })
);

suppliersRouter.post(
  "/",
  requirePermission("suppliers:write"),
  validateRequest({ body: createSupplierSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const supplierCode = `SUP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const supplier = await SupplierModel.create({
      ...req.body,
      mobile: normalizeMobile(req.body.mobile),
      email: req.body.email || undefined,
      gstin: req.body.gstin || undefined,
      pincode: req.body.pincode || undefined,
      businessId: req.tenant!.businessId,
      supplierCode
    });
    return sendSuccess(res, 201, "Supplier created", { supplier });
  })
);

suppliersRouter.get(
  "/:supplierId",
  requirePermission("suppliers:read"),
  validateRequest({ params: supplierIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const supplier = await SupplierModel.findOne({
      _id: req.params.supplierId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!supplier) throw new NotFoundError("Supplier not found");
    return sendSuccess(res, 200, "Supplier retrieved", { supplier });
  })
);

suppliersRouter.patch(
  "/:supplierId",
  requirePermission("suppliers:write"),
  validateRequest({ params: supplierIdParamsSchema, body: updateSupplierSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const supplier = await SupplierModel.findOne({
      _id: req.params.supplierId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!supplier) throw new NotFoundError("Supplier not found");

    const updates = { ...req.body };
    if (updates.mobile) updates.mobile = normalizeMobile(updates.mobile);
    Object.assign(supplier, updates);
    await supplier.save();

    return sendSuccess(res, 200, "Supplier updated", { supplier });
  })
);

suppliersRouter.delete(
  "/:supplierId",
  requirePermission("suppliers:write"),
  validateRequest({ params: supplierIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const supplier = await SupplierModel.findOneAndUpdate(
      { _id: req.params.supplierId, businessId: req.tenant!.businessId, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } },
      { new: true }
    );
    if (!supplier) throw new NotFoundError("Supplier not found");
    return sendSuccess(res, 200, "Supplier archived", { archived: true });
  })
);

suppliersRouter.get(
  "/:supplierId/ledger",
  requirePermission("suppliers:read"),
  validateRequest({ params: supplierIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const supplier = await SupplierModel.findOne({
      _id: req.params.supplierId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!supplier) throw new NotFoundError("Supplier not found");

    const [purchases, payments] = await Promise.all([
      PurchaseModel.find({
        businessId: req.tenant!.businessId,
        supplierId: supplier._id
      })
        .select("purchaseNumber grandTotalPaise paidPaise duePaise status purchaseDate")
        .sort({ purchaseDate: -1 })
        .limit(100),
      PaymentModel.find({
        businessId: req.tenant!.businessId,
        partyType: "SUPPLIER",
        partyId: supplier._id
      })
        .select("receiptNumber amountPaise paymentMode status paymentDate referenceType")
        .sort({ paymentDate: -1 })
        .limit(100)
    ]);

    return sendSuccess(res, 200, "Supplier ledger retrieved", {
      supplier,
      purchases,
      payments
    });
  })
);

export { suppliersRouter };
