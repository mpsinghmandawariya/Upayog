import { z } from "zod";
import { MEASUREMENT_UNITS } from "../../config/businessCatalog";

const variantSchema = z.object({
  sku: z.string().trim().min(1).max(60).toUpperCase(),
  label: z.string().trim().min(1).max(120),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(40).optional(),
  modelName: z.string().trim().max(80).optional(),
  imei: z.string().trim().max(40).optional(),
  serialNumber: z.string().trim().max(60).optional(),
  sellingPricePaise: z.coerce.number().int().min(0).optional()
});

const attributesSchema = z
  .object({
    brand: z.string().trim().max(80).optional(),
    size: z.string().trim().max(40).optional(),
    color: z.string().trim().max(40).optional(),
    fabricType: z.string().trim().max(80).optional(),
    design: z.string().trim().max(80).optional(),
    pattern: z.string().trim().max(80).optional(),
    batchNumber: z.string().trim().max(60).optional(),
    expiryDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    manufacturer: z.string().trim().max(120).optional(),
    composition: z.string().trim().max(240).optional(),
    isPrescriptionRequired: z.boolean().optional(),
    scheduleType: z.string().trim().max(40).optional(),
    wattage: z.string().trim().max(40).optional(),
    voltage: z.string().trim().max(40).optional(),
    warrantyMonths: z.coerce.number().int().min(0).max(240).optional(),
    imei: z.string().trim().max(40).optional(),
    serialNumber: z.string().trim().max(60).optional(),
    dimensions: z.string().trim().max(80).optional(),
    storage: z.string().trim().max(40).optional(),
    modelNumber: z.string().trim().max(80).optional()
  })
  .optional();

export const createProductSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  subcategory: z.string().trim().max(80).optional(),
  name: z.string().trim().min(2).max(180),
  sku: z.string().trim().min(1).max(60).toUpperCase(),
  barcode: z.string().trim().max(80).optional(),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || v.startsWith("/uploads/") || /^https?:\/\/.+/i.test(v),
      "Invalid image URL"
    )
    .optional()
    .or(z.literal("")),
  description: z.string().trim().max(1000).optional(),
  purchasePricePaise: z.coerce.number().int().min(0),
  sellingPricePaise: z.coerce.number().int().min(0),
  wholesalePricePaise: z.coerce.number().int().min(0).default(0),
  retailPricePaise: z.coerce.number().int().min(0).default(0),
  mrpPaise: z.coerce.number().int().min(0).optional(),
  gstRateBps: z.coerce.number().int().min(0).max(10000).default(1800),
  hsnCode: z.string().trim().max(20).optional(),
  unit: z.enum(MEASUREMENT_UNITS).default("piece"),
  customUnitName: z.string().trim().max(40).optional(),
  minStockMilli: z.coerce.number().int().min(0).default(5000),
  defaultSupplierId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  openingStockMilli: z.coerce.number().int().min(0).default(0),
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  variants: z.array(variantSchema).default([]),
  attributes: attributesSchema
});

export const updateProductSchema = createProductSchema
  .omit({ openingStockMilli: true, branchId: true })
  .partial()
  .extend({
    isActive: z.boolean().optional()
  });

export const productIdParamsSchema = z.object({
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

export const stockAdjustSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  variantSku: z.string().trim().toUpperCase().default("DEFAULT"),
  direction: z.enum(["IN", "OUT"]),
  quantityMilli: z.coerce.number().int().positive("Quantity must be positive"),
  unitCostPaise: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(300).optional()
});

export const stockTransferSchema = z.object({
  fromBranchId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  toBranchId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  variantSku: z.string().trim().toUpperCase().default("DEFAULT"),
  quantityMilli: z.coerce.number().int().positive("Transfer quantity must be positive"),
  notes: z.string().trim().max(300).optional()
});
