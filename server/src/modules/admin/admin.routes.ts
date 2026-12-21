import { Request, Response, Router } from "express";
import { z } from "zod";
import { BUSINESS_CATEGORIES } from "../../config/businessCatalog";
import { requireAuth, requireSuperAdmin } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { AuditLogModel } from "../audit/auditLog.model";
import { UserModel } from "../auth/user.model";
import { BusinessModel } from "../businesses/business.model";
import { OrganizationModel } from "../organizations/organization.model";
import {
  ensureSeededPlans,
  SubscriptionModel,
  SubscriptionPlanModel
} from "../subscriptions/subscription.model";

const updateStatusSchema = z.object({
  isActive: z.boolean().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional()
});

const updatePlanSchema = z.object({
  monthlyPricePaise: z.coerce.number().int().min(0).optional(),
  yearlyPricePaise: z.coerce.number().int().min(0).optional(),
  maxBusinesses: z.coerce.number().int().min(1).optional(),
  maxEmployeesPerBusiness: z.coerce.number().int().min(1).optional(),
  maxStorageMb: z.coerce.number().int().min(50).optional()
});

const adminRouter = Router();
adminRouter.use(requireAuth, requireSuperAdmin);

adminRouter.get(
  "/overview",
  asyncHandler(async (_req: Request, res: Response) => {
    await ensureSeededPlans();

    const [
      totalUsers,
      activeUsers,
      totalOrganizations,
      totalBusinesses,
      businessesByType,
      subscriptions,
      recentAuditLogs
    ] = await Promise.all([
      UserModel.countDocuments({}),
      UserModel.countDocuments({ isActive: true }),
      OrganizationModel.countDocuments({ isDeleted: false }),
      BusinessModel.countDocuments({ isDeleted: false }),
      BusinessModel.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: "$businessType", count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      SubscriptionModel.find({}),
      AuditLogModel.find({}).sort({ createdAt: -1 }).limit(30)
    ]);

    const totalRevenuePaise = subscriptions.reduce(
      (sum, s) => sum + s.paymentHistory.reduce((pSum, p) => pSum + p.amountPaise, 0),
      0
    );

    return sendSuccess(res, 200, "Super-Admin platform overview retrieved", {
      stats: {
        totalUsers,
        activeUsers,
        totalOrganizations,
        totalBusinesses,
        totalSubscriptionRevenuePaise: totalRevenuePaise,
        activeSubscriptions: subscriptions.filter((s) => s.status === "ACTIVE").length
      },
      businessesByType: businessesByType.map((b) => ({
        businessType: String(b._id),
        count: Number(b.count)
      })),
      recentAuditLogs
    });
  })
);

adminRouter.get(
  "/users",
  asyncHandler(async (_req: Request, res: Response) => {
    const users = await UserModel.find({})
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .limit(200);
    return sendSuccess(res, 200, "Platform users retrieved", { users });
  })
);

adminRouter.patch(
  "/users/:userId/status",
  validateRequest({ body: updateStatusSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await UserModel.findByIdAndUpdate(
      req.params.userId,
      { $set: { isActive: req.body.isActive ?? true } },
      { new: true }
    ).select("-passwordHash");
    if (!user) throw new NotFoundError("User not found");
    return sendSuccess(res, 200, "User status updated", { user });
  })
);

adminRouter.get(
  "/organizations",
  asyncHandler(async (_req: Request, res: Response) => {
    const organizations = await OrganizationModel.find({ isDeleted: false })
      .populate("ownerId", "fullName email mobile")
      .sort({ createdAt: -1 })
      .limit(200);
    return sendSuccess(res, 200, "Organizations retrieved", { organizations });
  })
);

adminRouter.patch(
  "/organizations/:organizationId/status",
  validateRequest({ body: updateStatusSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const org = await OrganizationModel.findByIdAndUpdate(
      req.params.organizationId,
      { $set: { status: req.body.status ?? "ACTIVE" } },
      { new: true }
    );
    if (!org) throw new NotFoundError("Organization not found");
    return sendSuccess(res, 200, "Organization status updated", { organization: org });
  })
);

adminRouter.get(
  "/businesses",
  asyncHandler(async (_req: Request, res: Response) => {
    const businesses = await BusinessModel.find({ isDeleted: false })
      .populate("organizationId", "name planTier")
      .sort({ createdAt: -1 })
      .limit(200);
    return sendSuccess(res, 200, "All platform businesses retrieved", { businesses });
  })
);

adminRouter.get(
  "/plans",
  asyncHandler(async (_req: Request, res: Response) => {
    const plans = await ensureSeededPlans();
    return sendSuccess(res, 200, "Subscription plans retrieved", { plans });
  })
);

adminRouter.patch(
  "/plans/:code",
  validateRequest({ body: updatePlanSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const plan = await SubscriptionPlanModel.findOneAndUpdate(
      { code: String(req.params.code).toUpperCase() },
      { $set: req.body },
      { new: true }
    );
    if (!plan) throw new NotFoundError("Subscription plan not found");
    return sendSuccess(res, 200, "Subscription plan updated", { plan });
  })
);

adminRouter.get(
  "/business-categories",
  (_req: Request, res: Response) => {
    return sendSuccess(res, 200, "Platform business categories", {
      categories: BUSINESS_CATEGORIES
    });
  }
);

export { adminRouter };
