import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import {
  archiveBusinessController,
  createBusinessController,
  getBusinessController,
  listBusinessesController,
  switchBusinessController,
  updateBusinessConfigController,
  updateBusinessController
} from "./businesses.controller";
import {
  businessIdParamsSchema,
  createBusinessSchema,
  updateBusinessConfigSchema,
  updateBusinessSchema
} from "./businesses.validation";

const businessesRouter = Router();

businessesRouter.use(requireAuth);

businessesRouter.get("/", listBusinessesController);
businessesRouter.post("/", validateRequest({ body: createBusinessSchema }), createBusinessController);
businessesRouter.get(
  "/:businessId",
  validateRequest({ params: businessIdParamsSchema }),
  getBusinessController
);
businessesRouter.post(
  "/:businessId/switch",
  validateRequest({ params: businessIdParamsSchema }),
  switchBusinessController
);
businessesRouter.patch(
  "/:businessId",
  validateRequest({ params: businessIdParamsSchema, body: updateBusinessSchema }),
  requireTenant,
  requirePermission("business:write"),
  updateBusinessController
);
businessesRouter.patch(
  "/:businessId/configuration",
  validateRequest({ params: businessIdParamsSchema, body: updateBusinessConfigSchema }),
  requireTenant,
  requirePermission("business:write"),
  updateBusinessConfigController
);
businessesRouter.delete(
  "/:businessId",
  validateRequest({ params: businessIdParamsSchema }),
  requireTenant,
  requirePermission("business:write"),
  archiveBusinessController
);

export { businessesRouter };
