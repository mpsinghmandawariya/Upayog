import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { ConflictError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { CategoryModel } from "./category.model";

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional(),
  parentCategoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional()
});

const updateCategorySchema = createCategorySchema.partial();

const categoryIdParamsSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const categoriesRouter = Router();
categoriesRouter.use(requireAuth, requireTenant);

categoriesRouter.get(
  "/",
  requirePermission("inventory:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const categories = await CategoryModel.find({
      businessId: req.tenant!.businessId,
      isDeleted: false
    }).sort({ name: 1 });
    return sendSuccess(res, 200, "Categories retrieved", { categories });
  })
);

categoriesRouter.post(
  "/",
  requirePermission("inventory:write"),
  validateRequest({ body: createCategorySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const existing = await CategoryModel.findOne({
      businessId: req.tenant!.businessId,
      name: req.body.name,
      isDeleted: false
    });
    if (existing) {
      throw new ConflictError(`Category '${req.body.name}' already exists`);
    }

    const category = await CategoryModel.create({
      ...req.body,
      businessId: req.tenant!.businessId
    });
    return sendSuccess(res, 201, "Category created", { category });
  })
);

categoriesRouter.patch(
  "/:categoryId",
  requirePermission("inventory:write"),
  validateRequest({ params: categoryIdParamsSchema, body: updateCategorySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const category = await CategoryModel.findOne({
      _id: req.params.categoryId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!category) {
      throw new NotFoundError("Category not found");
    }
    Object.assign(category, req.body);
    await category.save();
    return sendSuccess(res, 200, "Category updated", { category });
  })
);

categoriesRouter.delete(
  "/:categoryId",
  requirePermission("inventory:write"),
  validateRequest({ params: categoryIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const category = await CategoryModel.findOneAndUpdate(
      { _id: req.params.categoryId, businessId: req.tenant!.businessId, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } },
      { new: true }
    );
    if (!category) {
      throw new NotFoundError("Category not found");
    }
    return sendSuccess(res, 200, "Category archived", { archived: true });
  })
);

export { categoriesRouter };
