import { z } from "zod";
import { BUSINESS_CATEGORIES, BusinessCategoryCode } from "../../config/businessCatalog";

const categoryCodes = BUSINESS_CATEGORIES.map((c) => c.code) as [
  BusinessCategoryCode,
  ...BusinessCategoryCode[]
];

export const systemMetaQuerySchema = z.object({
  category: z.enum(categoryCodes).optional()
});

export type SystemMetaQuery = z.infer<typeof systemMetaQuerySchema>;
