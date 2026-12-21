import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import {
  changePasswordController,
  getMeController,
  listSessionsController,
  revokeSessionController,
  updateMeController
} from "./users.controller";
import {
  changePasswordSchema,
  sessionIdParamsSchema,
  updateProfileSchema
} from "./users.validation";

const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get("/me", getMeController);
usersRouter.patch("/me", validateRequest({ body: updateProfileSchema }), updateMeController);
usersRouter.post(
  "/me/change-password",
  validateRequest({ body: changePasswordSchema }),
  changePasswordController
);
usersRouter.get("/me/sessions", listSessionsController);
usersRouter.delete(
  "/me/sessions/:sessionId",
  validateRequest({ params: sessionIdParamsSchema }),
  revokeSessionController
);

export { usersRouter };
