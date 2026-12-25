import { Request, Response, Router } from "express";
import { z } from "zod";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { buildSafeSearchRegex } from "../../utils/regex";
import { generateSaleInvoicePdfBuffer } from "./invoicePdf.service";
import { SaleModel } from "./sale.model";
import {
  buildInvoiceSharePayload,
  cancelSaleInvoice,
  createSaleInvoice,
  processSalesReturn
} from "./sales.service";

const createSaleSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  customerId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  walkInCustomerName: z.string().trim().max(140).optional(),
  walkInCustomerMobile: z.string().trim().max(20).optional(),
  walkInCustomerState: z.string().trim().max(80).optional(),
  priceTier: z.enum(["SELLING", "WHOLESALE", "RETAIL"]).default("SELLING"),
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        variantSku: z.string().trim().optional(),
        quantityMilli: z.coerce.number().int().positive(),
        discountPaise: z.coerce.number().int().min(0).default(0)
      })
    )
    .min(1),
  invoiceDiscountPaise: z.coerce.number().int().min(0).default(0),
  paymentMode: z.enum(PAYMENT_MODES).default("CASH"),
  paidPaise: z.coerce.number().int().min(0).optional(),
  isGstInvoice: z.boolean().optional(),
  prescriptionVerified: z.boolean().optional(),
  prescriptionNotes: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional()
});

const returnSaleSchema = z.object({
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

const shareSaleSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL"])
});

const cancelSaleSchema = z.object({
  reason: z.string().trim().min(2).max(300)
});

const saleIdParamsSchema = z.object({
  saleId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const salesRouter = Router();
salesRouter.use(requireAuth, requireTenant);

salesRouter.get(
  "/",
  requirePermission("sales:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = req.query.search ? String(req.query.search).trim() : "";

    const filter: Record<string, unknown> = { businessId: req.tenant!.businessId };
    if (search) {
      const pattern = buildSafeSearchRegex(search);
      filter.$or = [
        { invoiceNumber: pattern },
        { "customerSnapshot.name": pattern },
        { "customerSnapshot.mobile": pattern }
      ];
    }

    const [total, sales] = await Promise.all([
      SaleModel.countDocuments(filter),
      SaleModel.find(filter)
        .sort({ invoiceDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Sales invoices retrieved",
      { sales },
      buildPaginationMeta(page, limit, total)
    );
  })
);

salesRouter.get(
  "/:saleId",
  requirePermission("sales:read"),
  validateRequest({ params: saleIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const sale = await SaleModel.findOne({
      _id: req.params.saleId,
      businessId: req.tenant!.businessId
    });
    if (!sale) throw new NotFoundError("Sale invoice not found");
    return sendSuccess(res, 200, "Sale invoice retrieved", { sale });
  })
);

salesRouter.get(
  "/:saleId/pdf",
  requirePermission("sales:read"),
  validateRequest({ params: saleIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const sale = await SaleModel.findOne({
      _id: req.params.saleId,
      businessId: req.tenant!.businessId
    });
    if (!sale) throw new NotFoundError("Sale invoice not found");

    const pdfBuffer = await generateSaleInvoicePdfBuffer(sale);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${sale.invoiceNumber}.pdf"`);
    return res.status(200).send(pdfBuffer);
  })
);

salesRouter.post(
  "/",
  requirePermission("sales:create"),
  validateRequest({ body: createSaleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const sale = await createSaleInvoice({
      ...req.body,
      businessId: req.tenant!.businessId,
      actorUserId: req.authUser!.id,
      actorPermissions: req.tenant!.permissions,
      actorRoleCode: req.tenant!.roleCode,
      allowNegativeStock: req.tenant!.allowNegativeStock,
      gstEnabled: req.tenant!.gstEnabled,
      requestId: res.locals.requestId ? String(res.locals.requestId) : undefined,
      ipAddress: getRequestIp(req)
    });
    return sendSuccess(res, 201, "Invoice generated successfully", { sale });
  })
);

salesRouter.post(
  "/:saleId/return",
  requirePermission("sales:return"),
  validateRequest({ params: saleIdParamsSchema, body: returnSaleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const salesReturn = await processSalesReturn({
      businessId: req.tenant!.businessId,
      saleId: String(req.params.saleId),
      items: req.body.items,
      reason: req.body.reason,
      actorUserId: req.authUser!.id,
      allowNegativeStock: req.tenant!.allowNegativeStock
    });
    return sendSuccess(res, 201, "Sales return processed", { salesReturn });
  })
);

salesRouter.post(
  "/:saleId/cancel",
  requirePermission("sales:cancel"),
  validateRequest({ params: saleIdParamsSchema, body: cancelSaleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const sale = await cancelSaleInvoice(
      req.tenant!.businessId,
      String(req.params.saleId),
      req.body.reason,
      req.authUser!.id,
      req.tenant!.allowNegativeStock
    );
    return sendSuccess(res, 200, "Invoice cancelled via stock reversal", { sale });
  })
);

salesRouter.post(
  "/:saleId/share",
  requirePermission("sales:read"),
  validateRequest({ params: saleIdParamsSchema, body: shareSaleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const sale = await SaleModel.findOne({
      _id: req.params.saleId,
      businessId: req.tenant!.businessId
    });
    if (!sale) throw new NotFoundError("Sale invoice not found");

    const payload = buildInvoiceSharePayload(sale, req.body.channel);
    return sendSuccess(res, 200, "Share payload generated", payload);
  })
);

export { salesRouter };
