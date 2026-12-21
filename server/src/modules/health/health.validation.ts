import { z } from "zod";

export const healthQuerySchema = z.object({
  includeDetails: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val !== "false")
});

export type HealthQueryInput = z.infer<typeof healthQuerySchema>;
