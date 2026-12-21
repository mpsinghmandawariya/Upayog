import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest";
import { getSystemMeta } from "./system.controller";
import { systemMetaQuerySchema } from "./system.validation";

const systemRouter = Router();

systemRouter.get("/meta", validateRequest({ query: systemMetaQuerySchema }), getSystemMeta);

export { systemRouter };
