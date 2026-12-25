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
import { SaleModel } from "../sales/sale.model";
import { CustomerModel } from "./customer.model";

const createCustomerSchema = z.object({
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
  customerCategory: z.enum(["RETAIL", "WHOLESALE", "VIP", "GOLD_LOAN", "RENTAL"]).default("RETAIL"),
  creditLimitPaise: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional()
});

const updateCustomerSchema = createCustomerSchema.partial();

const customerIdParamsSchema = z.object({
  customerId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const customersRouter = Router();
customersRouter.use(requireAuth, requireTenant);

customersRouter.get(
  "/",
  requirePermission("customers:read"),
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
        { customerCode: pattern }
      ];
    }

    const [total, customers] = await Promise.all([
      CustomerModel.countDocuments(filter),
      CustomerModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Customers retrieved",
      { customers },
      buildPaginationMeta(page, limit, total)
    );
  })
);

customersRouter.post(
  "/",
  requirePermission("customers:write"),
  validateRequest({ body: createCustomerSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const customerCode = `CUST-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const customer = await CustomerModel.create({
      ...req.body,
      mobile: normalizeMobile(req.body.mobile),
      email: req.body.email || undefined,
      gstin: req.body.gstin || undefined,
      pincode: req.body.pincode || undefined,
      businessId: req.tenant!.businessId,
      customerCode
    });
    return sendSuccess(res, 201, "Customer created", { customer });
  })
);

customersRouter.get(
  "/:customerId",
  requirePermission("customers:read"),
  validateRequest({ params: customerIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const customer = await CustomerModel.findOne({
      _id: req.params.customerId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!customer) throw new NotFoundError("Customer not found");
    return sendSuccess(res, 200, "Customer retrieved", { customer });
  })
);

customersRouter.patch(
  "/:customerId",
  requirePermission("customers:write"),
  validateRequest({ params: customerIdParamsSchema, body: updateCustomerSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const customer = await CustomerModel.findOne({
      _id: req.params.customerId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!customer) throw new NotFoundError("Customer not found");

    const updates = { ...req.body };
    if (updates.mobile) updates.mobile = normalizeMobile(updates.mobile);
    Object.assign(customer, updates);
    await customer.save();

    return sendSuccess(res, 200, "Customer updated", { customer });
  })
);

customersRouter.delete(
  "/:customerId",
  requirePermission("customers:write"),
  validateRequest({ params: customerIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: req.params.customerId, businessId: req.tenant!.businessId, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } },
      { new: true }
    );
    if (!customer) throw new NotFoundError("Customer not found");
    return sendSuccess(res, 200, "Customer archived", { archived: true });
  })
);

customersRouter.get(
  "/:customerId/ledger",
  requirePermission("customers:read"),
  validateRequest({ params: customerIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const customer = await CustomerModel.findOne({
      _id: req.params.customerId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!customer) throw new NotFoundError("Customer not found");

    const [sales, payments] = await Promise.all([
      SaleModel.find({
        businessId: req.tenant!.businessId,
        customerId: customer._id
      })
        .select("invoiceNumber grandTotalPaise paidPaise duePaise status invoiceDate")
        .sort({ invoiceDate: -1 })
        .limit(100),
      PaymentModel.find({
        businessId: req.tenant!.businessId,
        partyType: "CUSTOMER",
        partyId: customer._id
      })
        .select("receiptNumber amountPaise paymentMode status paymentDate referenceType")
        .sort({ paymentDate: -1 })
        .limit(100)
    ]);

    return sendSuccess(res, 200, "Customer ledger retrieved", {
      customer,
      sales,
      payments
    });
  })
);

export { customersRouter };
