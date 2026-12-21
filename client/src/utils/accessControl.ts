import type { ActiveBusinessDetails, BusinessCategoryCode } from "@/types/domain";

export type FeatureKey =
  | "dashboard"
  | "inventory"
  | "sales"
  | "purchases"
  | "parties"
  | "payments"
  | "accounting"
  | "jewellery"
  | "gold_loans"
  | "rental"
  | "team"
  | "settings"
  | "notifications"
  | "billing";

export type BusinessLane = "SHOP" | "JEWELLERY" | "GOLD_LOAN" | "RENTAL";

export function getBusinessLane(businessType?: BusinessCategoryCode | string | null): BusinessLane {
  if (businessType === "RENTAL") return "RENTAL";
  if (businessType === "GOLD_LOAN") return "GOLD_LOAN";
  if (businessType === "JEWELLERY") return "JEWELLERY";
  return "SHOP";
}

const LANE_ALLOWED_FEATURES: Record<BusinessLane, readonly FeatureKey[]> = {
  RENTAL: ["dashboard", "rental", "payments", "notifications", "team", "settings", "billing"],
  GOLD_LOAN: ["dashboard", "gold_loans", "payments", "notifications", "team", "settings", "billing"],
  JEWELLERY: [
    "dashboard",
    "sales",
    "jewellery",
    "inventory",
    "purchases",
    "parties",
    "payments",
    "accounting",
    "notifications",
    "team",
    "settings",
    "billing"
  ],
  SHOP: [
    "dashboard",
    "sales",
    "inventory",
    "purchases",
    "parties",
    "payments",
    "accounting",
    "notifications",
    "team",
    "settings",
    "billing"
  ]
};

export function isFeatureAllowedForBusinessType(
  feature: FeatureKey,
  businessType?: BusinessCategoryCode | string | null
): boolean {
  const lane = getBusinessLane(businessType);
  return LANE_ALLOWED_FEATURES[lane].includes(feature);
}

export function hasRolePermissionForFeature(
  feature: FeatureKey,
  roleCode: string,
  permissions: readonly string[],
  businessType?: BusinessCategoryCode | string | null
): boolean {
  if (roleCode === "BUSINESS_OWNER") {
    return true;
  }

  const hasAny = (required: readonly string[]) => required.some((p) => permissions.includes(p));
  const lane = getBusinessLane(businessType);

  switch (feature) {
    case "dashboard":
      return true;
    case "inventory":
      return hasAny(["inventory:read", "inventory:write", "stock:adjust", "stock:transfer"]);
    case "sales":
      return hasAny(["sales:create", "sales:read"]);
    case "purchases":
      return hasAny(["purchases:create", "purchases:read"]);
    case "parties":
      return hasAny(["customers:read", "suppliers:read"]);
    case "payments":
      if (hasAny(["payments:record", "payments:refund", "accounting:read"])) return true;
      if (lane === "RENTAL") return hasAny(["rental:manage"]);
      if (lane === "GOLD_LOAN") return hasAny(["gold_loan:manage"]);
      return false;
    case "accounting":
      return hasAny(["accounting:read", "accounting:write", "gst:read", "gst:export", "reports:read"]);
    case "jewellery":
      return hasAny(["jewellery:read", "jewellery:write", "jewellery:rates"]);
    case "gold_loans":
      return hasAny(["gold_loan:read", "gold_loan:manage", "gold_loan:kyc"]);
    case "rental":
      return hasAny(["rental:read", "rental:manage"]);
    case "team":
      return hasAny(["employees:read", "employees:manage", "roles:manage"]);
    case "settings":
      return hasAny(["business:write", "branches:manage"]);
    case "billing":
      return roleCode === "ADMINISTRATOR" || hasAny(["business:write"]);
    case "notifications":
      return permissions.includes("notifications:read") || permissions.length > 0;
    default:
      return false;
  }
}

/**
 * Single source of truth determining if the currently active business + enrolled role
 * can view or enter a feature area. Never leaks Shop features to Rental, Rental to Shop,
 * Gold Loan to others, or Owner controls to restricted employees.
 */
export function canAccessFeature(
  feature: FeatureKey,
  details: ActiveBusinessDetails | null
): boolean {
  if (!details) return false;
  const businessType = details.business.businessType;
  if (!isFeatureAllowedForBusinessType(feature, businessType)) {
    return false;
  }
  return hasRolePermissionForFeature(
    feature,
    details.membership.roleCode,
    details.membership.permissions,
    businessType
  );
}

export function getPrimaryNavFeatures(details: ActiveBusinessDetails | null): FeatureKey[] {
  const lane = getBusinessLane(details?.business.businessType);

  if (lane === "RENTAL") {
    return (["dashboard", "rental", "notifications", "payments"] as const).filter((f) =>
      canAccessFeature(f, details)
    );
  }
  if (lane === "GOLD_LOAN") {
    return (["dashboard", "gold_loans", "notifications", "payments"] as const).filter((f) =>
      canAccessFeature(f, details)
    );
  }
  if (lane === "JEWELLERY") {
    const candidate: FeatureKey[] = canAccessFeature("sales", details)
      ? ["dashboard", "sales", "jewellery", "parties"]
      : canAccessFeature("accounting", details)
        ? ["dashboard", "accounting", "payments", "parties"]
        : ["dashboard", "jewellery", "inventory", "notifications"];
    return candidate.filter((f) => canAccessFeature(f, details));
  }

  // SHOP lane: tailor top tabs to the enrolled employee role as well!
  const roleCode = details?.membership.roleCode ?? "";
  if (roleCode === "INVENTORY_MANAGER") {
    return (["dashboard", "inventory", "purchases", "notifications"] as const).filter((f) =>
      canAccessFeature(f, details)
    );
  }
  if (roleCode === "ACCOUNTANT") {
    return (["dashboard", "accounting", "payments", "parties"] as const).filter((f) =>
      canAccessFeature(f, details)
    );
  }
  return (["dashboard", "sales", "inventory", "parties"] as const).filter((f) =>
    canAccessFeature(f, details)
  );
}
