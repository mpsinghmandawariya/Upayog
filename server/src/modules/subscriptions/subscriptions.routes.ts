import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { ForbiddenError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { BusinessModel } from "../businesses/business.model";
import { BusinessMemberModel } from "../employees/businessMember.model";
import { OrganizationModel } from "../organizations/organization.model";
import { OrganizationMemberModel } from "../organizations/organizationMember.model";
import {
  ensureSeededPlans,
  PlanCode,
  SubscriptionModel,
  SubscriptionPlanModel
} from "./subscription.model";

const changePlanSchema = z.object({
  organizationId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  planCode: z.enum(["FREE", "BASIC", "PROFESSIONAL", "ENTERPRISE"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY")
});

const subscriptionsRouter = Router();

subscriptionsRouter.get(
  "/plans",
  asyncHandler(async (_req: Request, res: Response) => {
    const plans = await ensureSeededPlans();
    return sendSuccess(res, 200, "Subscription plans retrieved", { plans });
  })
);

subscriptionsRouter.use(requireAuth);

subscriptionsRouter.get(
  "/current/:organizationId",
  asyncHandler(async (req: Request, res: Response) => {
    const organizationId = String(req.params.organizationId);
    const membership = await OrganizationMemberModel.findOne({
      organizationId,
      userId: req.authUser!.id,
      status: "ACTIVE"
    });
    if (!membership) throw new ForbiddenError("You do not belong to this organization");

    await ensureSeededPlans();
    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError("Organization not found");

    let sub = await SubscriptionModel.findOne({ organizationId });
    if (!sub) {
      sub = await SubscriptionModel.create({
        organizationId,
        planCode: org.planTier,
        billingCycle: "MONTHLY",
        status: "ACTIVE"
      });
    }

    const plan = await SubscriptionPlanModel.findOne({ code: sub.planCode });
    const [businessCount, employeeCount] = await Promise.all([
      BusinessModel.countDocuments({ organizationId, isDeleted: false }),
      BusinessMemberModel.countDocuments({ organizationId, isDeleted: false })
    ]);

    return sendSuccess(res, 200, "Organization subscription & usage retrieved", {
      subscription: sub,
      plan,
      usage: {
        businessesUsed: businessCount,
        employeesUsed: employeeCount
      }
    });
  })
);

subscriptionsRouter.post(
  "/change-plan",
  validateRequest({ body: changePlanSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof changePlanSchema>;
    const membership = await OrganizationMemberModel.findOne({
      organizationId: body.organizationId,
      userId: req.authUser!.id,
      status: "ACTIVE"
    });
    if (!membership || !["ORG_OWNER", "ORG_ADMIN", "ORG_BILLING"].includes(membership.orgRole)) {
      throw new ForbiddenError("Only organization owners/billing admins can change plans");
    }

    await ensureSeededPlans();
    const plan = await SubscriptionPlanModel.findOne({ code: body.planCode as PlanCode });
    if (!plan) throw new NotFoundError("Plan not found");

    const org = await OrganizationModel.findById(body.organizationId);
    if (!org) throw new NotFoundError("Organization not found");

    const amountPaise =
      body.billingCycle === "YEARLY" ? plan.yearlyPricePaise : plan.monthlyPricePaise;
    const durationDays = body.billingCycle === "YEARLY" ? 365 : 30;
    const now = new Date();
    const periodEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    let sub = await SubscriptionModel.findOne({ organizationId: org._id });
    if (!sub) {
      sub = new SubscriptionModel({ organizationId: org._id });
    }

    sub.planCode = plan.code;
    sub.billingCycle = body.billingCycle;
    sub.status = "ACTIVE";
    sub.currentPeriodStart = now;
    sub.currentPeriodEnd = periodEnd;
    sub.paymentHistory.push({
      amountPaise,
      billingCycle: body.billingCycle,
      planCode: plan.code,
      paidAt: now,
      referenceId: `SUB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`
    });
    await sub.save();

    org.planTier = plan.code;
    await org.save();

    return sendSuccess(res, 200, `Subscription updated to ${plan.name}`, {
      subscription: sub,
      plan
    });
  })
);

export { subscriptionsRouter };
