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

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  isPlatformSuperAdmin: boolean;
  avatarUrl?: string;
  createdAt?: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  billingEmail: string;
  planTier: "FREE" | "BASIC" | "PROFESSIONAL" | "ENTERPRISE";
  orgRole: string;
  businessCount: number;
}

export interface AccessibleBusiness {
  id: string;
  name: string;
  code: string;
  businessType: BusinessCategoryCode;
  city: string;
  state: string;
  gstin?: string;
  logoUrl?: string;
  organizationId: string;
  organizationName: string;
  planTier: string;
  roleCode: string;
  roleName: string;
  enabledModules: string[];
  gstEnabled: boolean;
}

export interface BranchItem {
  id?: string;
  _id?: string;
  name: string;
  code: string;
  isPrimary: boolean;
  city: string;
  state: string;
  mobile: string;
  address?: string;
  pincode?: string;
  isActive: boolean;
}

export interface ActiveBusinessDetails {
  business: {
    id: string;
    organizationId: string;
    businessType: BusinessCategoryCode;
    name: string;
    code: string;
    gstin?: string;
    pan?: string;
    email: string;
    mobile: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    logoUrl?: string;
    upiId?: string;
    upiPayeeName?: string;
    financialYearStartMonth: number;
    invoicePrefix: string;
    invoiceNextSeq: number;
    status: string;
  };
  configuration: {
    enabledModules: string[];
    allowNegativeStock: boolean;
    gstEnabled: boolean;
    defaultTaxMode: "CGST_SGST" | "IGST";
    industrySettings: Record<string, unknown>;
    reminderSettings?: {
      lowStockAlerts: boolean;
      paymentDueAlerts: boolean;
      rentDueAlerts: boolean;
      goldLoanDueAlerts: boolean;
    };
  };
  branches: BranchItem[];
  membership: {
    id: string;
    employeeCode: string;
    roleCode: string;
    roleName: string;
    permissions: string[];
  };
}
