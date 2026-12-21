import { Request, Response } from "express";
import { getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  changeUserPassword,
  getUserProfile,
  listUserSessions,
  revokeUserSession,
  updateUserProfile
} from "./users.service";

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  const user = await getUserProfile(req.authUser!.id);
  return sendSuccess(res, 200, "Profile loaded", { user });
});

export const updateMeController = asyncHandler(async (req: Request, res: Response) => {
  const user = await updateUserProfile(req.authUser!.id, req.body);
  return sendSuccess(res, 200, "Profile updated", { user });
});

export const changePasswordController = asyncHandler(async (req: Request, res: Response) => {
  const result = await changeUserPassword(req.authUser!.id, req.body, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 200, "Password updated and active sessions revoked", result);
});

export const listSessionsController = asyncHandler(async (req: Request, res: Response) => {
  const sessions = await listUserSessions(req.authUser!.id);
  return sendSuccess(res, 200, "Active sessions retrieved", { sessions });
});

export const revokeSessionController = asyncHandler(async (req: Request, res: Response) => {
  const result = await revokeUserSession(req.authUser!.id, String(req.params.sessionId));
  return sendSuccess(res, 200, "Session revoked", result);
});
