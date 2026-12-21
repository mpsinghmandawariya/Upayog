import { Request, Response } from "express";
import { env } from "../../config/env";
import { AUTH_COOKIE_NAME, getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { UnauthorizedError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  loginUser,
  logoutAllSessions,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  rotateRefreshSession,
  sendVerificationOtp,
  verifyOtpCode
} from "./auth.service";

function attachRefreshCookie(res: Response, refreshToken: string): void {
  res.cookie(AUTH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE,
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: "/"
  });
}

export const registerController = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerUser(req.body, {
    userAgent: req.header("user-agent") ?? "unknown",
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });

  attachRefreshCookie(res, result.tokens.refreshToken);
  return sendSuccess(res, 201, "Account registered successfully", result);
});

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const result = await loginUser(req.body, {
    userAgent: req.header("user-agent") ?? "unknown",
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });

  attachRefreshCookie(res, result.tokens.refreshToken);
  return sendSuccess(res, 200, "Logged in successfully", result);
});

export const sendOtpController = asyncHandler(async (req: Request, res: Response) => {
  const result = await sendVerificationOtp(req.body);
  return sendSuccess(res, 200, "Verification challenge created", result);
});

export const verifyOtpController = asyncHandler(async (req: Request, res: Response) => {
  const user = await verifyOtpCode(req.body, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 200, "Verification completed successfully", { user });
});

export const forgotPasswordController = asyncHandler(async (req: Request, res: Response) => {
  const result = await requestPasswordReset(req.body.identifier);
  return sendSuccess(res, 200, "Password recovery processed", result);
});

export const resetPasswordController = asyncHandler(async (req: Request, res: Response) => {
  const result = await resetUserPassword(req.body, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 200, "Password has been reset successfully", result);
});

export const refreshController = asyncHandler(async (req: Request, res: Response) => {
  const rawToken =
    (req.body?.refreshToken as string | undefined) ||
    (req.cookies?.[AUTH_COOKIE_NAME] as string | undefined);

  if (!rawToken) {
    throw new UnauthorizedError("Refresh token is required");
  }

  const result = await rotateRefreshSession(rawToken, {
    userAgent: req.header("user-agent") ?? "unknown",
    ipAddress: getRequestIp(req)
  });

  attachRefreshCookie(res, result.tokens.refreshToken);
  return sendSuccess(res, 200, "Session refreshed", result);
});

export const logoutController = asyncHandler(async (req: Request, res: Response) => {
  const rawToken =
    (req.body?.refreshToken as string | undefined) ||
    (req.cookies?.[AUTH_COOKIE_NAME] as string | undefined);

  await logoutSession(rawToken);
  res.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
  return sendSuccess(res, 200, "Logged out successfully", { loggedOut: true });
});

export const logoutAllController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.authUser) {
    throw new UnauthorizedError("Authentication required");
  }
  await logoutAllSessions(req.authUser.id);
  res.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
  return sendSuccess(res, 200, "All sessions revoked", { loggedOutAll: true });
});
