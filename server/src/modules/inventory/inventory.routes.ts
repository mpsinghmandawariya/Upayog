import { Request, Response, Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { paginationQuerySchema } from "../../utils/pagination";
import { ProductModel } from "./product.model";
import {
  createProductSchema,
  productIdParamsSchema,
  updateProductSchema
} from "./inventory.validation";
import { createProduct, listProducts } from "./inventory.service";

const inventoryRouter = Router();
inventoryRouter.use(requireAuth, requireTenant);

inventoryRouter.get(
  "/",
  requirePermission("inventory:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await listProducts(req.tenant!.businessId, {
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
      search: req.query.search ? String(req.query.search) : undefined,
      categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
      barcode: req.query.barcode ? String(req.query.barcode) : undefined
    });
    return sendSuccess(res, 200, "Products retrieved", { products: result.products }, result.meta);
  })
);

inventoryRouter.get(
  "/expiring",
  requirePermission("inventory:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const days = Math.min(365, Math.max(1, Number(req.query.days ?? 30)));
    const cutoff = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const products = await ProductModel.find({
      businessId: req.tenant!.businessId,
      isDeleted: false,
      "attributes.expiryDate": { $lte: cutoff }
    }).sort({ "attributes.expiryDate": 1 });

    return sendSuccess(res, 200, "Expiring products retrieved", { products, windowDays: days });
  })
);

inventoryRouter.get(
  "/:productId",
  requirePermission("inventory:read"),
  validateRequest({ params: productIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const product = await ProductModel.findOne({
      _id: req.params.productId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    }).populate("categoryId", "name");

    if (!product) {
      throw new NotFoundError("Product not found");
    }
    return sendSuccess(res, 200, "Product retrieved", { product });
  })
);

inventoryRouter.post(
  "/",
  requirePermission("inventory:write"),
  validateRequest({ body: createProductSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const product = await createProduct(
      req.tenant!.businessId,
      req.authUser!.id,
      req.tenant!.allowNegativeStock,
      req.body
    );
    return sendSuccess(res, 201, "Product created", { product });
  })
);

inventoryRouter.patch(
  "/:productId",
  requirePermission("inventory:write"),
  validateRequest({ params: productIdParamsSchema, body: updateProductSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const product = await ProductModel.findOne({
      _id: req.params.productId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!product) {
      throw new NotFoundError("Product not found");
    }
    Object.assign(product, req.body);
    await product.save();
    return sendSuccess(res, 200, "Product updated", { product });
  })
);

inventoryRouter.delete(
  "/:productId",
  requirePermission("inventory:write"),
  validateRequest({ params: productIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const product = await ProductModel.findOneAndUpdate(
      { _id: req.params.productId, businessId: req.tenant!.businessId, isDeleted: false },
      { $set: { isDeleted: true, isActive: false, deletedAt: new Date() } },
      { new: true }
    );
    if (!product) {
      throw new NotFoundError("Product not found");
    }
    return sendSuccess(res, 200, "Product archived", { archived: true });
  })
);

export { inventoryRouter };
