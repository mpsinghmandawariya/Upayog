export type BusinessCategoryCode =
  | "TEXTILE"
  | "GROCERY"
  | "HARDWARE"
  | "ELECTRICAL"
  | "MOBILE"
  | "MEDICAL"
  | "JEWELLERY"
  | "WHOLESALE"
  | "GOLD_LOAN"
  | "RENTAL"
  | "OTHER";

export interface BusinessCategoryDefinition {
  code: BusinessCategoryCode;
  name: string;
  description: string;
  defaultModules: string[];
  recommendedUnits: string[];
  requiresGstByDefault: boolean;
  dynamicFields: string[];
}

export const BUSINESS_CATEGORIES: readonly BusinessCategoryDefinition[] = [
  {
    code: "TEXTILE",
    name: "Textile & Clothing",
    description: "Wholesale & retail fabric, garments, sarees, and apparel distribution.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["piece", "meter", "roll", "box"],
    requiresGstByDefault: true,
    dynamicFields: ["fabricType", "size", "color", "designCode", "baleNumber"]
  },
  {
    code: "GROCERY",
    name: "Grocery & Kirana",
    description: "Fast-moving daily staples, packaged goods, weight-based billing.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["kg", "g", "liter", "packet", "piece", "box"],
    requiresGstByDefault: true,
    dynamicFields: ["brand", "batchNumber", "expiryDate", "mrp"]
  },
  {
    code: "HARDWARE",
    name: "Hardware Store",
    description: "Tools, fasteners, plumbing, paints, and contractor supplies.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["piece", "kg", "meter", "box"],
    requiresGstByDefault: true,
    dynamicFields: ["materialGrade", "dimension", "brand", "warrantyMonths"]
  },
  {
    code: "ELECTRICAL",
    name: "Electrical Shop",
    description: "Cables, switchgear, lighting, appliances, and warranty items.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["piece", "meter", "roll", "box"],
    requiresGstByDefault: true,
    dynamicFields: ["voltageRating", "wattage", "serialNumber", "warrantyMonths"]
  },
  {
    code: "MOBILE",
    name: "Mobile & Electronics",
    description: "Smartphones, accessories, IMEI tracking, and warranty management.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["piece", "box"],
    requiresGstByDefault: true,
    dynamicFields: ["imei1", "imei2", "modelNumber", "storageVariant", "warrantyMonths"]
  },
  {
    code: "MEDICAL",
    name: "Medical & Pharmacy",
    description: "Medicines, surgical goods, batch/expiry compliance, and GST invoices.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["packet", "box", "piece", "liter"],
    requiresGstByDefault: true,
    dynamicFields: ["batchNumber", "expiryDate", "manufacturer", "scheduleType", "drugLicenseNo"]
  },
  {
    code: "JEWELLERY",
    name: "Jewellery Shop",
    description: "Gold, silver, and diamond ornaments with purity, weight, and rate valuation.",
    defaultModules: ["inventory", "jewellery", "sales", "purchases", "customers", "suppliers", "gst", "payments"],
    recommendedUnits: ["gram", "piece"],
    requiresGstByDefault: true,
    dynamicFields: ["metalType", "purity", "carat", "grossWeightMg", "netWeightMg", "stoneWeightMg", "huid"]
  },
  {
    code: "WHOLESALE",
    name: "Wholesale Distributor",
    description: "Bulk market distribution, salesperson tracking, credit ledgers, and e-bills.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "payments", "employees"],
    recommendedUnits: ["box", "packet", "roll", "piece", "kg"],
    requiresGstByDefault: true,
    dynamicFields: ["wholesaleMinQty", "creditDays", "assignedMerchant", "dispatchRegion"]
  },
  {
    code: "GOLD_LOAN",
    name: "Gold Loan Business",
    description: "Pledged gold collateral management, KYC photos, monthly interest, and release tracking.",
    defaultModules: ["gold_loans", "customers", "payments", "notifications", "reports"],
    recommendedUnits: ["gram", "piece"],
    requiresGstByDefault: false,
    dynamicFields: ["purity", "grossWeightMg", "netWeightMg", "monthlyInterestBps", "loanTenureMonths"]
  },
  {
    code: "RENTAL",
    name: "Rental Management",
    description: "Houses, shops, commercial properties, land, vehicles, machinery, and equipment rentals.",
    defaultModules: ["rental", "customers", "payments", "notifications", "reports"],
    recommendedUnits: ["custom"],
    requiresGstByDefault: false,
    dynamicFields: ["assetCategory", "securityDepositPaise", "rentCycle", "dueDayOfMonth", "addressOrSerial"]
  },
  {
    code: "OTHER",
    name: "Custom Business",
    description: "Flexible workspace with selectable modules and custom units.",
    defaultModules: ["inventory", "sales", "purchases", "customers", "suppliers", "payments"],
    recommendedUnits: ["piece", "kg", "gram", "meter", "liter", "box", "packet", "roll", "custom"],
    requiresGstByDefault: false,
    dynamicFields: ["customAttributes"]
  }
];

export const BUSINESS_ROLES = [
  "BUSINESS_OWNER",
  "ADMINISTRATOR",
  "MANAGER",
  "MERCHANT",
  "ACCOUNTANT",
  "INVENTORY_MANAGER",
  "SALESPERSON",
  "STAFF"
] as const;

export const MEASUREMENT_UNITS = [
  "piece",
  "kg",
  "gram",
  "meter",
  "liter",
  "box",
  "packet",
  "roll",
  "custom"
] as const;

export const PAYMENT_MODES = [
  "CASH",
  "UPI",
  "BANK_TRANSFER",
  "CARD",
  "ONLINE_GATEWAY",
  "CREDIT"
] as const;

export const RENTAL_ASSET_CATEGORIES = [
  "HOUSE",
  "SHOP",
  "COMMERCIAL_PROPERTY",
  "LAND",
  "VEHICLE",
  "MACHINERY",
  "EQUIPMENT",
  "OTHER"
] as const;

export const PLATFORM_PHASES = [
  { phase: 0, title: "Architecture & Project Planning", status: "COMPLETED" },
  { phase: 1, title: "MERN Project Initialization", status: "COMPLETED" },
  { phase: 2, title: "UI Design System & Application Layouts", status: "COMPLETED" },
  { phase: 3, title: "Authentication & Onboarding", status: "COMPLETED" },
  { phase: 4, title: "Organization & Multi-Business Management", status: "COMPLETED" },
  { phase: 5, title: "Employee & Permission Management", status: "COMPLETED" },
  { phase: 6, title: "Inventory & Stock Management", status: "COMPLETED" },
  { phase: 7, title: "Customer & Supplier Management", status: "COMPLETED" },
  { phase: 8, title: "Sales & Billing", status: "COMPLETED" },
  { phase: 9, title: "Purchase Management", status: "COMPLETED" },
  { phase: 10, title: "Payment Management", status: "COMPLETED" },
  { phase: 11, title: "GST & Accounting", status: "COMPLETED" },
  { phase: 12, title: "Industry Modules (Textile, Grocery, Hardware, Electrical, Mobile, Medical)", status: "COMPLETED" },
  { phase: 13, title: "Jewellery Management", status: "COMPLETED" },
  { phase: 14, title: "Gold Loan Management", status: "COMPLETED" },
  { phase: 15, title: "Rental Management", status: "COMPLETED" },
  { phase: 16, title: "Reports & Analytics", status: "COMPLETED" },
  { phase: 17, title: "Notifications & Integrations", status: "COMPLETED" },
  { phase: 18, title: "SaaS Subscription System", status: "COMPLETED" },
  { phase: 19, title: "Super-Admin Dashboard", status: "COMPLETED" },
  { phase: 20, title: "Security, Performance & Testing", status: "COMPLETED" },
  { phase: 21, title: "AWS Deployment (IaC, Docker & CI/CD Ready)", status: "COMPLETED" },
  { phase: 22, title: "Production Verification & Documentation", status: "COMPLETED" }
] as const;
