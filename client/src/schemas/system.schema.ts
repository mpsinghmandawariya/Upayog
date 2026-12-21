import { z } from "zod";

export const apiErrorDetailSchema = z.object({
  field: z.string().optional(),
  message: z.string()
});

export function createApiResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    success: z.literal(true),
    message: z.string(),
    data: dataSchema,
    meta: z.record(z.unknown()).optional(),
    requestId: z.string(),
    timestamp: z.string()
  });
}

export const databaseStatusSchema = z.object({
  state: z.enum(["disconnected", "connected", "connecting", "disconnecting"]),
  readyState: z.number(),
  databaseName: z.string().nullable(),
  host: z.string().nullable(),
  topology: z.enum(["replicaSet", "standalone", "unknown"]),
  replicaSetName: z.string().nullable(),
  transactionsSupported: z.boolean()
});

export const serviceHealthSchema = z.object({
  status: z.enum(["healthy", "degraded"]),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  uptimeSeconds: z.number(),
  nodeVersion: z.string(),
  memoryUsageMb: z.object({
    rss: z.number(),
    heapUsed: z.number(),
    heapTotal: z.number()
  }),
  database: databaseStatusSchema.optional()
});

export const dbDiagnosticsSchema = z.object({
  ok: z.boolean(),
  latencyMs: z.number(),
  serverVersion: z.string().nullable(),
  status: databaseStatusSchema
});

export const businessCategorySchema = z.object({
  code: z.string(),
  name: z.string(),
  description: z.string(),
  defaultModules: z.array(z.string()),
  recommendedUnits: z.array(z.string()),
  requiresGstByDefault: z.boolean(),
  dynamicFields: z.array(z.string())
});

export const roadmapPhaseSchema = z.object({
  phase: z.number(),
  title: z.string(),
  status: z.enum(["COMPLETED", "IN_PROGRESS", "PLANNED"])
});

export const platformMetadataSchema = z.object({
  platformName: z.string(),
  apiVersion: z.string(),
  architecture: z.string(),
  financialPrecision: z.string(),
  businessCategories: z.array(businessCategorySchema),
  roles: z.array(z.string()),
  measurementUnits: z.array(z.string()),
  paymentModes: z.array(z.string()),
  rentalAssetCategories: z.array(z.string()),
  roadmapPhases: z.array(roadmapPhaseSchema)
});

export const categoryFilterFormSchema = z.object({
  category: z.string().optional(),
  search: z.string().max(80, "Search text cannot exceed 80 characters").optional()
});

export type ServiceHealth = z.infer<typeof serviceHealthSchema>;
export type DbDiagnostics = z.infer<typeof dbDiagnosticsSchema>;
export type BusinessCategory = z.infer<typeof businessCategorySchema>;
export type PlatformMetadata = z.infer<typeof platformMetadataSchema>;
export type CategoryFilterFormValues = z.infer<typeof categoryFilterFormSchema>;
