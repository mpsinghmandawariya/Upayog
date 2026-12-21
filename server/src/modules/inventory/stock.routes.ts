import { Request, Response, Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { StockBalanceModel } from "./stockBalance.model";
import { StockMovementModel } from "./stockMovement.model";
import { stockAdjustSchema, stockTransferSchema } from "./inventory.validation";
import {
  adjustStock,
  getInventoryValuation,
  getLowStockAlerts,
  transferStock
} from "./inventory.service";

const stockRouter = Router();
stockRouter.use(requireAuth, requireTenant);

stockRouter.get(
  "/balances",
  requirePermission("inventory:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = { businessId: req.tenant!.businessId };
    if (req.query.branchId) filter.branchId = req.query.branchId;
    if (req.query.productId) filter.productId = req.query.productId;

    const balances = await StockBalanceModel.find(filter)
      .populate("branchId", "name code")
      .populate("productId", "name sku unit minStockMilli");

    return sendSuccess(res, 200, "Stock balances retrieved", { balances });
  })
);

stockRouter.get(
  "/movements",
  requirePermission("inventory:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const filter: Record<string, unknown> = { businessId: req.tenant!.businessId };
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.branchId) filter.branchId = req.query.branchId;

    const [total, movements] = await Promise.all([
      StockMovementModel.countDocuments(filter),
      StockMovementModel.find(filter)
        .populate("branchId", "name code")
        .populate("productId", "name sku unit")
        .populate("createdByUserId", "fullName")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Stock movement history retrieved",
      { movements },
      buildPaginationMeta(page, limit, total)
    );
  })
);

stockRouter.get(
  "/low-stock",
  requirePermission("inventory:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const items = await getLowStockAlerts(req.tenant!.businessId);
    return sendSuccess(res, 200, "Low stock alerts retrieved", { items });
  })
);

stockRouter.get(
  "/valuation",
  requirePermission("inventory:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const valuation = await getInventoryValuation(req.tenant!.businessId);
    return sendSuccess(res, 200, "Inventory valuation calculated", { valuation });
  })
);

stockRouter.post(
  "/adjust",
  requirePermission("stock:adjust"),
  validateRequest({ body: stockAdjustSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await adjustStock(
      req.tenant!.businessId,
      req.authUser!.id,
      req.tenant!.allowNegativeStock,
      req.body
    );
    return sendSuccess(res, 200, "Stock adjusted successfully", result);
  })
);

stockRouter.post(
  "/transfer",
  requirePermission("stock:transfer"),
  validateRequest({ body: stockTransferSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await transferStock(
      req.tenant!.businessId,
      req.authUser!.id,
      req.tenant!.allowNegativeStock,
      req.body
    );
    return sendSuccess(res, 200, "Stock transferred between branches", result);
  })
);

export { stockRouter };
