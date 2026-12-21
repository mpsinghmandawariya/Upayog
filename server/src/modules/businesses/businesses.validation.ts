import { z } from "zod";
import { BUSINESS_CATEGORIES, BusinessCategoryCode } from "../../config/businessCatalog";

const categoryCodes = BUSINESS_CATEGORIES.map((c) => c.code) as [
  BusinessCategoryCode,
  ...BusinessCategoryCode[]
];

export const createBusinessSchema = z.object({
  organizationId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid organizationId"),
  businessType: z.enum(categoryCodes),
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(160),
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may only contain letters, numbers, hyphens, and underscores")
    .optional(),
  gstin: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{15}$/, "GSTIN must be 15 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  pan: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, "Invalid PAN format")
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email("Valid business email is required").toLowerCase(),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Valid mobile number is required"),
  address: z.string().trim().min(3, "Business address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits"),
  financialYearStartMonth: z.coerce.number().int().min(1).max(12).default(4),
  invoicePrefix: z.string().trim().min(1).max(16).default("INV"),
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID (e.g., shop@okaxis)")
    .optional()
    .or(z.literal("")),
  upiPayeeName: z.string().trim().max(120).optional().or(z.literal("")),
  gstEnabled: z.boolean().optional(),
  allowNegativeStock: z.boolean().default(false),
  enabledModules: z.array(z.string().trim().min(1)).optional(),
  industrySettings: z.record(z.unknown()).optional()
});

export const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  gstin: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{15}$/, "GSTIN must be 15 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  pan: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, "Invalid PAN format")
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email().toLowerCase().optional(),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/).optional(),
  address: z.string().trim().min(3).max(300).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/).optional(),
  logoUrl: z.string().trim().url().optional().or(z.literal("")),
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID (e.g., shop@okaxis)")
    .optional()
    .or(z.literal("")),
  upiPayeeName: z.string().trim().max(120).optional().or(z.literal("")),
  financialYearStartMonth: z.coerce.number().int().min(1).max(12).optional(),
  invoicePrefix: z.string().trim().min(1).max(16).optional()
});

export const updateBusinessConfigSchema = z.object({
  enabledModules: z.array(z.string().trim().min(1)).optional(),
  allowNegativeStock: z.boolean().optional(),
  gstEnabled: z.boolean().optional(),
  defaultTaxMode: z.enum(["CGST_SGST", "IGST"]).optional(),
  industrySettings: z.record(z.unknown()).optional(),
  reminderSettings: z
    .object({
      lowStockAlerts: z.boolean().optional(),
      paymentDueAlerts: z.boolean().optional(),
      rentDueAlerts: z.boolean().optional(),
      goldLoanDueAlerts: z.boolean().optional()
    })
    .optional()
});

export const businessIdParamsSchema = z.object({
  businessId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid businessId")
});
