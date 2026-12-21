import crypto from "crypto";
import { ForbiddenError, NotFoundError } from "../../utils/appError";
import { runInTransaction } from "../../utils/transaction";
import { recordAuditLog } from "../audit/audit.service";
import { UserModel } from "../auth/user.model";
import { BusinessModel } from "../businesses/business.model";
import { OrganizationModel } from "./organization.model";
import { OrganizationMemberModel } from "./organizationMember.model";

function buildOrgSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "org"}-${suffix}`;
}

export async function createOrganization(
  userId: string,
  input: { name: string; billingEmail?: string },
  meta: { ipAddress: string; requestId?: string }
) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError("Authenticated user not found");
  }

  return runInTransaction(async (session) => {
    const [org] = await OrganizationModel.create(
      [
        {
          name: input.name.trim(),
          slug: buildOrgSlug(input.name),
          ownerId: user._id,
          billingEmail: (input.billingEmail || user.email).toLowerCase(),
          planTier: "FREE"
        }
      ],
      session ? { session } : undefined
    );

    if (!org) {
      throw new Error("Failed to create organization");
    }

    await OrganizationMemberModel.create(
      [
        {
          organizationId: org._id,
          userId: user._id,
          orgRole: "ORG_OWNER",
          status: "ACTIVE"
        }
      ],
      session ? { session } : undefined
    );

    await recordAuditLog({
      organizationId: org._id,
      actorUserId: user._id,
      action: "ORGANIZATION_CREATED",
      resourceType: "Organization",
      resourceId: org._id.toString(),
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      session
    });

    return {
      id: org._id.toString(),
      name: org.name,
      slug: org.slug,
      billingEmail: org.billingEmail,
      planTier: org.planTier,
      orgRole: "ORG_OWNER",
      businessCount: 0,
      createdAt: org.createdAt
    };
  });
}

export async function listUserOrganizations(userId: string) {
  const memberships = await OrganizationMemberModel.find({
    userId,
    status: "ACTIVE"
  }).populate("organizationId");

  const results = [];
  for (const membership of memberships) {
    const org = membership.organizationId as unknown as {
      _id: { toString(): string };
      name: string;
      slug: string;
      billingEmail: string;
      planTier: string;
      status: string;
      isDeleted: boolean;
      createdAt: Date;
    } | null;

    if (!org || org.isDeleted) {
      continue;
    }

    const businessCount = await BusinessModel.countDocuments({
      organizationId: org._id,
      isDeleted: false
    });

    results.push({
      id: org._id.toString(),
      name: org.name,
      slug: org.slug,
      billingEmail: org.billingEmail,
      planTier: org.planTier,
      status: org.status,
      orgRole: membership.orgRole,
      businessCount,
      createdAt: org.createdAt
    });
  }

  return results;
}

export async function getOrganizationById(userId: string, organizationId: string) {
  const membership = await OrganizationMemberModel.findOne({
    organizationId,
    userId,
    status: "ACTIVE"
  });
  if (!membership) {
    throw new ForbiddenError("You do not belong to this organization");
  }

  const org = await OrganizationModel.findOne({ _id: organizationId, isDeleted: false });
  if (!org) {
    throw new NotFoundError("Organization not found");
  }

  const businesses = await BusinessModel.find({
    organizationId: org._id,
    isDeleted: false
  }).select("_id name code businessType city state status");

  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    billingEmail: org.billingEmail,
    planTier: org.planTier,
    status: org.status,
    orgRole: membership.orgRole,
    businesses: businesses.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      code: b.code,
      businessType: b.businessType,
      city: b.city,
      state: b.state,
      status: b.status
    })),
    createdAt: org.createdAt
  };
}

export async function updateOrganization(
  userId: string,
  organizationId: string,
  input: { name?: string; billingEmail?: string }
) {
  const membership = await OrganizationMemberModel.findOne({
    organizationId,
    userId,
    status: "ACTIVE"
  });
  if (!membership || !["ORG_OWNER", "ORG_ADMIN"].includes(membership.orgRole)) {
    throw new ForbiddenError("Only organization owners or admins can update organization details");
  }

  const org = await OrganizationModel.findOne({ _id: organizationId, isDeleted: false });
  if (!org) {
    throw new NotFoundError("Organization not found");
  }

  if (input.name !== undefined) {
    org.name = input.name.trim();
  }
  if (input.billingEmail !== undefined) {
    org.billingEmail = input.billingEmail.toLowerCase();
  }
  await org.save();

  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    billingEmail: org.billingEmail,
    planTier: org.planTier
  };
}
