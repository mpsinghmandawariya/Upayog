import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import {
  createOrganizationController,
  getOrganizationController,
  listOrganizationsController,
  updateOrganizationController
} from "./organizations.controller";
import {
  createOrganizationSchema,
  organizationIdParamsSchema,
  updateOrganizationSchema
} from "./organizations.validation";

const organizationsRouter = Router();

organizationsRouter.use(requireAuth);

organizationsRouter.get("/", listOrganizationsController);
organizationsRouter.post("/", validateRequest({ body: createOrganizationSchema }), createOrganizationController);
organizationsRouter.get(
  "/:organizationId",
  validateRequest({ params: organizationIdParamsSchema }),
  getOrganizationController
);
organizationsRouter.patch(
  "/:organizationId",
  validateRequest({ params: organizationIdParamsSchema, body: updateOrganizationSchema }),
  updateOrganizationController
);

export { organizationsRouter };
