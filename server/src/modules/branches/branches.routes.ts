import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { ConflictError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { BranchModel } from "./branch.model";

const createBranchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/),
  isPrimary: z.boolean().default(false)
});

const updateBranchSchema = createBranchSchema.partial().extend({
  isActive: z.boolean().optional()
});

const branchIdParamsSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid branchId")
});

const branchesRouter = Router();
branchesRouter.use(requireAuth, requireTenant);

branchesRouter.get(
  "/",
  requirePermission("business:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const branches = await BranchModel.find({
      businessId: req.tenant!.businessId,
      isDeleted: false
    }).sort({ isPrimary: -1, createdAt: 1 });
    return sendSuccess(res, 200, "Branches retrieved", { branches });
  })
);

branchesRouter.post(
  "/",
  requirePermission("branches:manage"),
  validateRequest({ body: createBranchSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const existing = await BranchModel.findOne({
      businessId: req.tenant!.businessId,
      code: req.body.code
    });
    if (existing) {
      throw new ConflictError(`Branch code '${req.body.code}' already exists in this business`);
    }

    if (req.body.isPrimary) {
      await BranchModel.updateMany(
        { businessId: req.tenant!.businessId },
        { $set: { isPrimary: false } }
      );
    }

    const branch = await BranchModel.create({
      ...req.body,
      email: req.body.email || undefined,
      businessId: req.tenant!.businessId
    });
    return sendSuccess(res, 201, "Branch created successfully", { branch });
  })
);

branchesRouter.patch(
  "/:branchId",
  requirePermission("branches:manage"),
  validateRequest({ params: branchIdParamsSchema, body: updateBranchSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const branch = await BranchModel.findOne({
      _id: req.params.branchId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!branch) {
      throw new NotFoundError("Branch not found");
    }

    if (req.body.isPrimary === true) {
      await BranchModel.updateMany(
        { businessId: req.tenant!.businessId },
        { $set: { isPrimary: false } }
      );
    }

    Object.assign(branch, req.body);
    await branch.save();
    return sendSuccess(res, 200, "Branch updated", { branch });
  })
);

export { branchesRouter };
