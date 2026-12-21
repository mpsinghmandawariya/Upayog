import crypto from "crypto";
import { BUSINESS_CATEGORIES, BusinessCategoryCode } from "../../config/businessCatalog";
import { DEFAULT_ROLE_TEMPLATES, getDefaultIndustrySettings } from "../../config/permissions";
import { ConflictError, ForbiddenError, NotFoundError } from "../../utils/appError";
import { runInTransaction } from "../../utils/transaction";
import { recordAuditLog } from "../audit/audit.service";
import { UserModel } from "../auth/user.model";
import { BranchModel } from "../branches/branch.model";
import { BusinessMemberModel } from "../employees/businessMember.model";
import { OrganizationModel } from "../organizations/organization.model";
import { OrganizationMemberModel } from "../organizations/organizationMember.model";
import { RoleModel } from "../roles/role.model";
import { BusinessModel } from "./business.model";
import { BusinessConfigurationModel } from "./businessConfiguration.model";

const PLAN_BUSINESS_LIMITS: Record<string, number> = {
  FREE: 5,
  BASIC: 10,
  PROFESSIONAL: 25,
  ENTERPRISE: 100
};

function generateBusinessCode(name: string): string {
  const prefix = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 6);
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix || "BIZ"}-${rand}`;
}

export async function createBusiness(
  userId: string,
  input: {
    organizationId: string;
    businessType: BusinessCategoryCode;
    name: string;
    code?: string;
    gstin?: string;
    pan?: string;
    email: string;
    mobile: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    financialYearStartMonth: number;
    invoicePrefix: string;
    upiId?: string;
    upiPayeeName?: string;
    gstEnabled?: boolean;
    allowNegativeStock: boolean;
    enabledModules?: string[];
    industrySettings?: Record<string, unknown>;
  },
  meta: { ipAddress: string; requestId?: string }
) {
  const orgMembership = await OrganizationMemberModel.findOne({
    organizationId: input.organizationId,
    userId,
    status: "ACTIVE"
  });
  if (!orgMembership || !["ORG_OWNER", "ORG_ADMIN"].includes(orgMembership.orgRole)) {
    throw new ForbiddenError("Only organization owners or admins can create businesses");
  }

  const org = await OrganizationModel.findOne({
    _id: input.organizationId,
    isDeleted: false
  });
  if (!org) {
    throw new NotFoundError("Organization not found");
  }

  const currentBusinessCount = await BusinessModel.countDocuments({
    organizationId: org._id,
    isDeleted: false
  });
  const maxBusinesses = PLAN_BUSINESS_LIMITS[org.planTier] ?? 5;
  if (currentBusinessCount >= maxBusinesses) {
    throw new ForbiddenError(
      `Business limit reached for ${org.planTier} plan (${maxBusinesses} businesses). Upgrade plan to add more.`
    );
  }

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError("Authenticated user not found");
  }

  const categoryDef = BUSINESS_CATEGORIES.find((c) => c.code === input.businessType);
  if (!categoryDef) {
    throw new Error(`Unsupported business category: ${input.businessType}`);
  }

  const code = (input.code?.trim() || generateBusinessCode(input.name)).toUpperCase();
  const duplicateCode = await BusinessModel.findOne({
    organizationId: org._id,
    code
  });
  if (duplicateCode) {
    throw new ConflictError(`Business code '${code}' already exists in this organization`);
  }

  const enabledModules =
    input.enabledModules && input.enabledModules.length > 0
      ? input.enabledModules
      : [...categoryDef.defaultModules];

  const gstEnabled = input.gstEnabled ?? categoryDef.requiresGstByDefault;
  const industrySettings = {
    ...getDefaultIndustrySettings(input.businessType),
    ...(input.industrySettings ?? {})
  };

  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;

    const [business] = await BusinessModel.create(
      [
        {
          organizationId: org._id,
          businessType: input.businessType,
          name: input.name.trim(),
          code,
          gstin: input.gstin || undefined,
          pan: input.pan || undefined,
          email: input.email.toLowerCase(),
          mobile: input.mobile.trim(),
          address: input.address.trim(),
          city: input.city.trim(),
          state: input.state.trim(),
          pincode: input.pincode.trim(),
          financialYearStartMonth: input.financialYearStartMonth,
          invoicePrefix: input.invoicePrefix.toUpperCase(),
          invoiceNextSeq: 1,
          upiId: input.upiId || undefined,
          upiPayeeName: input.upiPayeeName || undefined
        }
      ],
      opts
    );

    if (!business) {
      throw new Error("Failed to create business");
    }

    const [configuration] = await BusinessConfigurationModel.create(
      [
        {
          businessId: business._id,
          businessType: input.businessType,
          enabledModules,
          allowNegativeStock: input.allowNegativeStock,
          gstEnabled,
          industrySettings
        }
      ],
      opts
    );

    const [primaryBranch] = await BranchModel.create(
      [
        {
          businessId: business._id,
          name: "Main Branch",
          code: "MAIN",
          isPrimary: true,
          mobile: business.mobile,
          email: business.email,
          address: business.address,
          city: business.city,
          state: business.state,
          pincode: business.pincode
        }
      ],
      opts
    );

    const roles = await RoleModel.create(
      DEFAULT_ROLE_TEMPLATES.map((tpl) => ({
        businessId: business._id,
        name: tpl.name,
        code: tpl.code,
        description: tpl.description,
        isSystem: true,
        permissions: tpl.permissions
      })),
      opts
    );

    const ownerRole = roles.find((r) => r.code === "BUSINESS_OWNER");
    if (!ownerRole || !primaryBranch || !configuration) {
      throw new Error("Failed to initialize default business role or branch");
    }

    await BusinessMemberModel.create(
      [
        {
          businessId: business._id,
          organizationId: org._id,
          userId: user._id,
          roleId: ownerRole._id,
          branchIds: [primaryBranch._id],
          employeeCode: "EMP-001",
          displayName: user.fullName,
          mobile: user.mobile,
          email: user.email,
          designation: "Owner",
          isSalesperson: true,
          status: "ACTIVE"
        }
      ],
      opts
    );

    await recordAuditLog({
      organizationId: org._id,
      businessId: business._id,
      actorUserId: user._id,
      action: "BUSINESS_CREATED",
      resourceType: "Business",
      resourceId: business._id.toString(),
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      metadata: { businessType: business.businessType, name: business.name },
      session
    });

    return {
      business: {
        id: business._id.toString(),
        organizationId: org._id.toString(),
        businessType: business.businessType,
        name: business.name,
        code: business.code,
        gstin: business.gstin,
        pan: business.pan,
        email: business.email,
        mobile: business.mobile,
        address: business.address,
        city: business.city,
        state: business.state,
        pincode: business.pincode,
        financialYearStartMonth: business.financialYearStartMonth,
        invoicePrefix: business.invoicePrefix,
        upiId: business.upiId,
        upiPayeeName: business.upiPayeeName,
        status: business.status
      },
      configuration: {
        enabledModules: configuration.enabledModules,
        allowNegativeStock: configuration.allowNegativeStock,
        gstEnabled: configuration.gstEnabled,
        defaultTaxMode: configuration.defaultTaxMode,
        industrySettings: configuration.industrySettings
      },
      primaryBranch: {
        id: primaryBranch._id.toString(),
        name: primaryBranch.name,
        code: primaryBranch.code
      }
    };
  });
}

export async function listAccessibleBusinesses(userId: string) {
  const memberships = await BusinessMemberModel.find({
    userId,
    status: "ACTIVE",
    isDeleted: false
  })
    .populate("roleId")
    .populate("businessId")
    .populate("organizationId");

  const businesses = [];
  for (const m of memberships) {
    const biz = m.businessId as unknown as {
      _id: { toString(): string };
      name: string;
      code: string;
      businessType: BusinessCategoryCode;
      city: string;
      state: string;
      gstin?: string;
      logoUrl?: string;
      status: string;
      isDeleted: boolean;
    } | null;

    const org = m.organizationId as unknown as {
      _id: { toString(): string };
      name: string;
      planTier: string;
    } | null;

    const role = m.roleId as unknown as {
      code: string;
      name: string;
      permissions: string[];
    } | null;

    if (!biz || biz.isDeleted || biz.status !== "ACTIVE" || !role) {
      continue;
    }

    const config = await BusinessConfigurationModel.findOne({ businessId: biz._id });

    businesses.push({
      id: biz._id.toString(),
      name: biz.name,
      code: biz.code,
      businessType: biz.businessType,
      city: biz.city,
      state: biz.state,
      gstin: biz.gstin,
      logoUrl: biz.logoUrl,
      organizationId: org?._id.toString() ?? "",
      organizationName: org?.name ?? "",
      planTier: org?.planTier ?? "FREE",
      roleCode: role.code,
      roleName: role.name,
      enabledModules: config?.enabledModules ?? [],
      gstEnabled: config?.gstEnabled ?? true
    });
  }

  return businesses;
}

export async function getActiveBusinessDetails(businessId: string, userId: string) {
  const business = await BusinessModel.findOne({ _id: businessId, isDeleted: false });
  if (!business) {
    throw new NotFoundError("Business not found");
  }

  const membership = await BusinessMemberModel.findOne({
    businessId: business._id,
    userId,
    status: "ACTIVE",
    isDeleted: false
  }).populate<{ roleId: { code: string; name: string; permissions: string[] } }>("roleId");

  if (!membership || !membership.roleId) {
    throw new ForbiddenError("You do not have access to this business");
  }

  const [configuration, branches] = await Promise.all([
    BusinessConfigurationModel.findOne({ businessId: business._id }),
    BranchModel.find({ businessId: business._id, isDeleted: false }).sort({ isPrimary: -1, name: 1 })
  ]);

  const effectivePerms = new Set<string>(membership.roleId.permissions);
  for (const p of membership.customPermissions) {
    effectivePerms.add(p);
  }
  for (const d of membership.deniedPermissions) {
    effectivePerms.delete(d);
  }

  return {
    business: {
      id: business._id.toString(),
      organizationId: business.organizationId.toString(),
      businessType: business.businessType,
      name: business.name,
      code: business.code,
      gstin: business.gstin,
      pan: business.pan,
      email: business.email,
      mobile: business.mobile,
      address: business.address,
      city: business.city,
      state: business.state,
      pincode: business.pincode,
      logoUrl: business.logoUrl,
      upiId: business.upiId,
      upiPayeeName: business.upiPayeeName,
      financialYearStartMonth: business.financialYearStartMonth,
      invoicePrefix: business.invoicePrefix,
      invoiceNextSeq: business.invoiceNextSeq,
      status: business.status
    },
    configuration,
    branches: branches.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      code: b.code,
      isPrimary: b.isPrimary,
      city: b.city,
      state: b.state,
      mobile: b.mobile,
      isActive: b.isActive
    })),
    membership: {
      id: membership._id.toString(),
      employeeCode: membership.employeeCode,
      roleCode: membership.roleId.code,
      roleName: membership.roleId.name,
      permissions: Array.from(effectivePerms)
    }
  };
}

export async function switchBusiness(
  businessId: string,
  userId: string,
  meta: { ipAddress: string; requestId?: string }
) {
  const details = await getActiveBusinessDetails(businessId, userId);

  await recordAuditLog({
    organizationId: details.business.organizationId,
    businessId: details.business.id,
    actorUserId: userId,
    action: "BUSINESS_SWITCHED",
    resourceType: "Business",
    resourceId: details.business.id,
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return details;
}

export async function updateBusinessDetails(
  businessId: string,
  input: {
    name?: string;
    gstin?: string;
    pan?: string;
    email?: string;
    mobile?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    logoUrl?: string;
    upiId?: string;
    upiPayeeName?: string;
    financialYearStartMonth?: number;
    invoicePrefix?: string;
  }
) {
  const business = await BusinessModel.findOne({ _id: businessId, isDeleted: false });
  if (!business) {
    throw new NotFoundError("Business not found");
  }

  if (input.name !== undefined) business.name = input.name.trim();
  if (input.gstin !== undefined) business.gstin = input.gstin || undefined;
  if (input.pan !== undefined) business.pan = input.pan || undefined;
  if (input.email !== undefined) business.email = input.email.toLowerCase();
  if (input.mobile !== undefined) business.mobile = input.mobile.trim();
  if (input.address !== undefined) business.address = input.address.trim();
  if (input.city !== undefined) business.city = input.city.trim();
  if (input.state !== undefined) business.state = input.state.trim();
  if (input.pincode !== undefined) business.pincode = input.pincode.trim();
  if (input.logoUrl !== undefined) business.logoUrl = input.logoUrl || undefined;
  if (input.upiId !== undefined) business.upiId = input.upiId ? input.upiId.trim().toLowerCase() : undefined;
  if (input.upiPayeeName !== undefined) {
    business.upiPayeeName = input.upiPayeeName ? input.upiPayeeName.trim() : undefined;
  }
  if (input.financialYearStartMonth !== undefined) {
    business.financialYearStartMonth = input.financialYearStartMonth;
  }
  if (input.invoicePrefix !== undefined) {
    business.invoicePrefix = input.invoicePrefix.toUpperCase();
  }

  await business.save();
  return business;
}

export async function updateBusinessConfiguration(
  businessId: string,
  input: {
    enabledModules?: string[];
    allowNegativeStock?: boolean;
    gstEnabled?: boolean;
    defaultTaxMode?: "CGST_SGST" | "IGST";
    industrySettings?: Record<string, unknown>;
    reminderSettings?: {
      lowStockAlerts?: boolean;
      paymentDueAlerts?: boolean;
      rentDueAlerts?: boolean;
      goldLoanDueAlerts?: boolean;
    };
  }
) {
  const config = await BusinessConfigurationModel.findOne({ businessId });
  if (!config) {
    throw new NotFoundError("Business configuration not found");
  }

  if (input.enabledModules !== undefined) config.enabledModules = input.enabledModules;
  if (input.allowNegativeStock !== undefined) config.allowNegativeStock = input.allowNegativeStock;
  if (input.gstEnabled !== undefined) config.gstEnabled = input.gstEnabled;
  if (input.defaultTaxMode !== undefined) config.defaultTaxMode = input.defaultTaxMode;
  if (input.industrySettings !== undefined) {
    config.industrySettings = { ...config.industrySettings, ...input.industrySettings };
  }
  if (input.reminderSettings !== undefined) {
    config.reminderSettings = {
      ...config.reminderSettings,
      ...input.reminderSettings
    };
  }

  await config.save();
  return config;
}

export async function archiveBusiness(businessId: string, actorUserId: string) {
  const business = await BusinessModel.findOne({ _id: businessId, isDeleted: false });
  if (!business) {
    throw new NotFoundError("Business not found");
  }

  business.status = "ARCHIVED";
  business.isDeleted = true;
  business.deletedAt = new Date();
  await business.save();

  await recordAuditLog({
    organizationId: business.organizationId,
    businessId: business._id,
    actorUserId,
    action: "BUSINESS_ARCHIVED",
    resourceType: "Business",
    resourceId: business._id.toString()
  });

  return { archived: true, businessId };
}
