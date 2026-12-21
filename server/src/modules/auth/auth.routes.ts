import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { authRateLimiter } from "../../middleware/rateLimiter";
import { validateRequest } from "../../middleware/validateRequest";
import {
  forgotPasswordController,
  loginController,
  logoutAllController,
  logoutController,
  refreshController,
  registerController,
  resetPasswordController,
  sendOtpController,
  verifyOtpController
} from "./auth.controller";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema
} from "./auth.validation";

const authRouter = Router();

authRouter.post("/register", authRateLimiter, validateRequest({ body: registerSchema }), registerController);
authRouter.post("/login", authRateLimiter, validateRequest({ body: loginSchema }), loginController);
authRouter.post("/send-otp", authRateLimiter, validateRequest({ body: sendOtpSchema }), sendOtpController);
authRouter.post("/verify-otp", authRateLimiter, validateRequest({ body: verifyOtpSchema }), verifyOtpController);
authRouter.post(
  "/forgot-password",
  authRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  forgotPasswordController
);
authRouter.post(
  "/reset-password",
  authRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  resetPasswordController
);
authRouter.post("/refresh", validateRequest({ body: refreshTokenSchema }), refreshController);
authRouter.post("/logout", logoutController);
authRouter.post("/logout-all", requireAuth, logoutAllController);

export { authRouter };
