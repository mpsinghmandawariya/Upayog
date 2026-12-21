import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters").max(140),
  billingEmail: z.string().trim().email("Enter a valid billing email").toLowerCase().optional()
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  billingEmail: z.string().trim().email().toLowerCase().optional()
});

export const organizationIdParamsSchema = z.object({
  organizationId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid organization ID")
});
