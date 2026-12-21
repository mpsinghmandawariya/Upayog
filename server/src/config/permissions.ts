import { BusinessCategoryCode } from "../config/businessCatalog";

export const ALL_PERMISSIONS = [
  "business:read",
  "business:write",
  "branches:manage",
  "employees:read",
  "employees:manage",
  "roles:manage",
  "inventory:read",
  "inventory:write",
  "stock:adjust",
  "stock:transfer",
  "customers:read",
  "customers:write",
  "suppliers:read",
  "suppliers:write",
  "sales:create",
  "sales:read",
  "sales:discount",
  "sales:return",
  "sales:cancel",
  "purchases:create",
  "purchases:read",
  "purchases:return",
  "payments:record",
  "payments:refund",
  "accounting:read",
  "accounting:write",
  "gst:read",
  "gst:export",
  "medical:dispense_rx",
  "jewellery:read",
  "jewellery:write",
  "jewellery:rates",
  "gold_loan:read",
  "gold_loan:manage",
  "gold_loan:kyc",
  "rental:read",
  "rental:manage",
  "reports:read",
  "reports:export",
  "notifications:read",
  "audit:read"
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export interface DefaultRoleTemplate {
  code: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
}

export const DEFAULT_ROLE_TEMPLATES: readonly DefaultRoleTemplate[] = [
  {
    code: "BUSINESS_OWNER",
    name: "Owner",
    description: "Full access across all business modules, settings, and employees.",
    permissions: [...ALL_PERMISSIONS]
  },
  {
    code: "ADMINISTRATOR",
    name: "Administrator",
    description: "Administrative control over operations, branches, employees, and modules.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "roles:manage")
  },
  {
    code: "MANAGER",
    name: "Manager",
    description: "Manages daily store operations, billing, inventory, customers, and reports.",
    permissions: [
      "business:read",
      "employees:read",
      "inventory:read",
      "inventory:write",
      "stock:adjust",
      "stock:transfer",
      "customers:read",
      "customers:write",
      "suppliers:read",
      "suppliers:write",
      "sales:create",
      "sales:read",
      "sales:discount",
      "sales:return",
      "purchases:create",
      "purchases:read",
      "purchases:return",
      "payments:record",
      "accounting:read",
      "gst:read",
      "jewellery:read",
      "jewellery:write",
      "jewellery:rates",
      "gold_loan:read",
      "gold_loan:manage",
      "rental:read",
      "rental:manage",
      "reports:read",
      "reports:export",
      "notifications:read"
    ]
  },
  {
    code: "MERCHANT",
    name: "Merchant",
    description: "Handles POS sales, wholesale/retail billing, stock lookup, and customer payments.",
    permissions: [
      "business:read",
      "inventory:read",
      "customers:read",
      "customers:write",
      "sales:create",
      "sales:read",
      "sales:discount",
      "payments:record",
      "jewellery:read",
      "rental:read",
      "notifications:read"
    ]
  },
  {
    code: "ACCOUNTANT",
    name: "Accountant",
    description: "Manages GST summaries, ledgers, payments, purchases, and financial exports.",
    permissions: [
      "business:read",
      "customers:read",
      "suppliers:read",
      "sales:read",
      "purchases:read",
      "payments:record",
      "payments:refund",
      "accounting:read",
      "accounting:write",
      "gst:read",
      "gst:export",
      "reports:read",
      "reports:export",
      "audit:read",
      "notifications:read"
    ]
  },
  {
    code: "INVENTORY_MANAGER",
    name: "Inventory Manager",
    description: "Manages products, categories, stock balances, adjustments, transfers, and purchases.",
    permissions: [
      "business:read",
      "inventory:read",
      "inventory:write",
      "stock:adjust",
      "stock:transfer",
      "suppliers:read",
      "purchases:create",
      "purchases:read",
      "purchases:return",
      "jewellery:read",
      "jewellery:write",
      "notifications:read"
    ]
  },
  {
    code: "SALESPERSON",
    name: "Salesperson",
    description: "Field/counter salesperson creating bills and managing assigned customers.",
    permissions: [
      "business:read",
      "inventory:read",
      "customers:read",
      "customers:write",
      "sales:create",
      "sales:read",
      "payments:record",
      "jewellery:read",
      "notifications:read"
    ]
  },
  {
    code: "STAFF",
    name: "Staff",
    description: "Standard view & assisted operational access.",
    permissions: [
      "business:read",
      "inventory:read",
      "customers:read",
      "sales:read",
      "rental:read",
      "notifications:read"
    ]
  }
];

export function getDefaultIndustrySettings(category: BusinessCategoryCode): Record<string, unknown> {
  switch (category) {
    case "TEXTILE":
      return { enableVariants: true, supportWholesaleTiers: true, defaultUnit: "meter" };
    case "GROCERY":
      return { trackExpiry: true, trackBatch: true, expiryAlertDays: 30 };
    case "MEDICAL":
      return {
        trackExpiry: true,
        trackBatch: true,
        requireRxControlForScheduledDrugs: true,
        expiryAlertDays: 60
      };
    case "MOBILE":
      return { trackImei: true, trackWarranty: true };
    case "ELECTRICAL":
      return { trackSerialNumber: true, trackWarranty: true };
    case "JEWELLERY":
      return {
        supportedPurities: ["18K", "22K", "24K"],
        defaultMakingChargeType: "PER_GRAM",
        enablePublicCatalogue: true
      };
    case "GOLD_LOAN":
      return {
        defaultMonthlyInterestBps: 150,
        maxLtvBps: 7500,
        encryptKycFields: true
      };
    case "RENTAL":
      return {
        defaultLateFeeBps: 200,
        defaultGraceDays: 5,
        enableOnlineRentGateway: true
      };
    default:
      return {};
  }
}
