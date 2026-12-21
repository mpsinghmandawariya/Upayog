import { describe, expect, it } from "vitest";
import type { ActiveBusinessDetails, BusinessCategoryCode } from "@/types/domain";
import { canAccessFeature, getPrimaryNavFeatures } from "@/utils/accessControl";

function mockDetails(
  businessType: BusinessCategoryCode,
  roleCode: string,
  permissions: string[]
): ActiveBusinessDetails {
  return {
    business: {
      id: "biz-1",
      name: "Test Workspace",
      code: "TST-001",
      businessType,
      gstin: undefined,
      pan: undefined,
      email: "test@upayog.in",
      mobile: "9876543210",
      address: "Main Market",
      city: "Surat",
      state: "Gujarat",
      pincode: "395002",
      invoicePrefix: "INV",
      organizationId: "org-1",
      financialYearStartMonth: 4,
      invoiceNextSeq: 1,
      status: "ACTIVE"
    },
    configuration: {
      enabledModules: [],
      gstEnabled: businessType !== "RENTAL" && businessType !== "GOLD_LOAN",
      allowNegativeStock: false,
      defaultTaxMode: "CGST_SGST",
      industrySettings: {}
    },
    branches: [],
    membership: {
      id: "mem-1",
      employeeCode: "EMP-001",
      roleCode,
      roleName: roleCode,
      permissions
    }
  };
}

describe("Strict business-type and role feature isolation", () => {
  it("shows ONLY Rental features when enrolled in Rental", () => {
    const rentalOwner = mockDetails("RENTAL", "BUSINESS_OWNER", []);
    expect(canAccessFeature("rental", rentalOwner)).toBe(true);
    expect(canAccessFeature("payments", rentalOwner)).toBe(true);
    expect(canAccessFeature("inventory", rentalOwner)).toBe(false);
    expect(canAccessFeature("sales", rentalOwner)).toBe(false);
    expect(canAccessFeature("purchases", rentalOwner)).toBe(false);
    expect(canAccessFeature("parties", rentalOwner)).toBe(false);
    expect(canAccessFeature("accounting", rentalOwner)).toBe(false);
    expect(canAccessFeature("jewellery", rentalOwner)).toBe(false);
    expect(canAccessFeature("gold_loans", rentalOwner)).toBe(false);
  });

  it("shows ONLY Shop features when enrolled in Textile/Kirana/Mobile/Medical shop", () => {
    const shopOwner = mockDetails("TEXTILE", "BUSINESS_OWNER", []);
    expect(canAccessFeature("sales", shopOwner)).toBe(true);
    expect(canAccessFeature("inventory", shopOwner)).toBe(true);
    expect(canAccessFeature("parties", shopOwner)).toBe(true);
    expect(canAccessFeature("rental", shopOwner)).toBe(false);
    expect(canAccessFeature("gold_loans", shopOwner)).toBe(false);
    expect(canAccessFeature("jewellery", shopOwner)).toBe(false);
  });

  it("shows ONLY Gold Loan features when enrolled in Gold Loan", () => {
    const loanOwner = mockDetails("GOLD_LOAN", "BUSINESS_OWNER", []);
    expect(canAccessFeature("gold_loans", loanOwner)).toBe(true);
    expect(canAccessFeature("payments", loanOwner)).toBe(true);
    expect(canAccessFeature("rental", loanOwner)).toBe(false);
    expect(canAccessFeature("inventory", loanOwner)).toBe(false);
    expect(canAccessFeature("sales", loanOwner)).toBe(false);
    expect(canAccessFeature("jewellery", loanOwner)).toBe(false);
  });

  it("enforces employee role permissions within a Shop", () => {
    const cashier = mockDetails("GROCERY", "MERCHANT", [
      "inventory:read",
      "customers:read",
      "sales:create",
      "sales:read",
      "payments:record",
      "notifications:read"
    ]);
    expect(canAccessFeature("sales", cashier)).toBe(true);
    expect(canAccessFeature("inventory", cashier)).toBe(true);
    expect(canAccessFeature("purchases", cashier)).toBe(false);
    expect(canAccessFeature("accounting", cashier)).toBe(false);
    expect(canAccessFeature("team", cashier)).toBe(false);
    expect(canAccessFeature("settings", cashier)).toBe(false);
    expect(canAccessFeature("billing", cashier)).toBe(false);
    expect(getPrimaryNavFeatures(cashier)).toEqual(["dashboard", "sales", "inventory", "parties"]);

    const invMgr = mockDetails("HARDWARE", "INVENTORY_MANAGER", [
      "inventory:read",
      "inventory:write",
      "purchases:create",
      "purchases:read",
      "notifications:read"
    ]);
    expect(canAccessFeature("sales", invMgr)).toBe(false);
    expect(getPrimaryNavFeatures(invMgr)).toEqual(["dashboard", "inventory", "purchases", "notifications"]);
  });
});
