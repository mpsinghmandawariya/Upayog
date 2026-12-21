import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { BusinessModel } from "../modules/businesses/business.model";
import { BusinessConfigurationModel } from "../modules/businesses/businessConfiguration.model";
import { BusinessMemberModel } from "../modules/employees/businessMember.model";
import { IRole } from "../modules/roles/role.model";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "../utils/appError";

/**
 * Verifies tenant business isolation strictly from authenticated membership records.
 * Never trusts client-supplied organizationId, role, or permissions.
 */
export async function requireTenant(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError("Authentication required");
    }

    const rawBusinessId = req.header("x-business-id") || req.params.businessId;
    if (!rawBusinessId || !mongoose.Types.ObjectId.isValid(rawBusinessId)) {
      throw new BadRequestError("Valid X-Business-Id header or businessId parameter is required");
    }

    const business = await BusinessModel.findOne({
      _id: rawBusinessId,
      isDeleted: false,
      status: "ACTIVE"
    });

    if (!business) {
      throw new NotFoundError("Business not found or archived");
    }

    const member = await BusinessMemberModel.findOne({
      businessId: business._id,
      userId: req.authUser.id,
      status: "ACTIVE",
      isDeleted: false
    }).populate<{ roleId: IRole }>("roleId");

    if (!member || !member.roleId) {
      throw new ForbiddenError("You do not have active membership access to this business");
    }

    const config = await BusinessConfigurationModel.findOne({ businessId: business._id });

    const effectivePermissions = new Set<string>(member.roleId.permissions);
    for (const perm of member.customPermissions) {
      effectivePermissions.add(perm);
    }
    for (const denied of member.deniedPermissions) {
      effectivePermissions.delete(denied);
    }

    req.tenant = {
      organizationId: business.organizationId.toString(),
      businessId: business._id.toString(),
      businessType: business.businessType,
      businessName: business.name,
      businessState: business.state,
      memberId: member._id.toString(),
      roleCode: member.roleId.code,
      roleName: member.roleId.name,
      permissions: effectivePermissions,
      branchIds: member.branchIds.map((b) => b.toString()),
      enabledModules: new Set<string>(config?.enabledModules ?? []),
      allowNegativeStock: config?.allowNegativeStock ?? false,
      gstEnabled: config?.gstEnabled ?? true
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      next(new UnauthorizedError("Tenant business context required"));
      return;
    }

    if (req.tenant.roleCode === "BUSINESS_OWNER") {
      next();
      return;
    }

    const missing = requiredPermissions.filter((perm) => !req.tenant!.permissions.has(perm));
    if (missing.length > 0) {
      next(new ForbiddenError(`Missing required permission(s): ${missing.join(", ")}`));
      return;
    }

    next();
  };
}

export function requireModule(moduleKey: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      next(new UnauthorizedError("Tenant business context required"));
      return;
    }

    if (!req.tenant.enabledModules.has(moduleKey)) {
      next(new ForbiddenError(`Module '${moduleKey}' is not enabled for this business`));
      return;
    }

    next();
  };
}
