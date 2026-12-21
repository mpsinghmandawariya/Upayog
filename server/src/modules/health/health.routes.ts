import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest";
import { getDatabaseHealth, getServiceHealth } from "./health.controller";
import { healthQuerySchema } from "./health.validation";

const healthRouter = Router();

healthRouter.get("/", validateRequest({ query: healthQuerySchema }), getServiceHealth);
healthRouter.get("/db", getDatabaseHealth);

export { healthRouter };
