import { Request, Response, Router } from "express";
import { z } from "zod";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { PaymentModel } from "./payment.model";
import {
  createGatewayOrderAdapter,
  processPaymentWebhook,
  recordCustomerOrSupplierSettlement,
  refundPayment
} from "./payments.service";

const settlementSchema = z.object({
  partyType: z.enum(["CUSTOMER", "SUPPLIER"]),
  partyId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  amountPaise: z.coerce.number().int().positive(),
  paymentMode: z.enum(PAYMENT_MODES),
  notes: z.string().trim().max(300).optional()
});

const gatewayOrderSchema = z.object({
  amountPaise: z.coerce.number().int().positive(),
  referenceType: z.enum(["SALE", "RENTAL", "GOLD_LOAN", "CUSTOMER_RECEIPT"]),
  referenceId: z.string().min(1),
  partyType: z.enum(["CUSTOMER", "TENANT"]).optional(),
  partyId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional()
});

const webhookSchema = z.object({
  provider: z.string().min(1),
  eventId: z.string().min(1),
  eventType: z.string().min(1),
  gatewayOrderId: z.string().min(1),
  gatewayPaymentId: z.string().min(1),
  amountPaise: z.coerce.number().int().positive()
});

const paymentIdParamsSchema = z.object({
  paymentId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const paymentsRouter = Router();

// Public gateway webhook endpoint verified exclusively via HMAC-SHA256 signature
paymentsRouter.post(
  "/webhook",
  validateRequest({ body: webhookSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const signature = req.header("x-webhook-signature") ?? "";
    const result = await processPaymentWebhook({
      ...req.body,
      rawBody: JSON.stringify(req.body),
      signature
    });
    return sendSuccess(res, 200, "Webhook processed", result);
  })
);

paymentsRouter.use(requireAuth, requireTenant);

paymentsRouter.get(
  "/",
  requirePermission("payments:record"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const filter: Record<string, unknown> = { businessId: req.tenant!.businessId };
    if (req.query.referenceType) filter.referenceType = String(req.query.referenceType);

    const [total, payments] = await Promise.all([
      PaymentModel.countDocuments(filter),
      PaymentModel.find(filter)
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Payments retrieved",
      { payments },
      buildPaginationMeta(page, limit, total)
    );
  })
);

paymentsRouter.post(
  "/settlement",
  requirePermission("payments:record"),
  validateRequest({ body: settlementSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const idempotencyKey = req.header("idempotency-key") || undefined;
    const result = await recordCustomerOrSupplierSettlement({
      businessId: req.tenant!.businessId,
      ...req.body,
      idempotencyKey,
      actorUserId: req.authUser!.id
    });
    return sendSuccess(res, 201, "Settlement payment recorded", result);
  })
);

paymentsRouter.post(
  "/gateway/order",
  requirePermission("payments:record"),
  validateRequest({ body: gatewayOrderSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const idempotencyKey = req.header("idempotency-key") || undefined;
    const result = await createGatewayOrderAdapter({
      businessId: req.tenant!.businessId,
      ...req.body,
      idempotencyKey,
      actorUserId: req.authUser!.id
    });
    return sendSuccess(res, 201, "Payment gateway order created", result);
  })
);

paymentsRouter.post(
  "/:paymentId/refund",
  requirePermission("payments:refund"),
  validateRequest({ params: paymentIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await refundPayment(
      req.tenant!.businessId,
      String(req.params.paymentId),
      req.authUser!.id,
      req.body?.notes
    );
    return sendSuccess(res, 200, "Payment refunded", result);
  })
);

export { paymentsRouter };
