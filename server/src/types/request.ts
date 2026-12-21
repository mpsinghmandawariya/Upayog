import { Request } from "express";

export const AUTH_COOKIE_NAME = "upayog_refresh_token";

export interface AuthenticatedUser {
  id: string;
  email: string;
  mobile: string;
  fullName: string;
  isPlatformSuperAdmin: boolean;
}

export interface TenantContext {
  organizationId: string;
  businessId: string;
  businessType: string;
  businessName: string;
  businessState: string;
  memberId: string;
  roleCode: string;
  roleName: string;
  permissions: Set<string>;
  branchIds: string[];
  enabledModules: Set<string>;
  allowNegativeStock: boolean;
  gstEnabled: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      tenant?: TenantContext;
    }
  }
}

export function getRequestIp(req: Request): string {
  const forwarded = req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.ip || "unknown";
}
