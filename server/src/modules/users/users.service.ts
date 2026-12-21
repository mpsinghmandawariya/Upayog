import bcrypt from "bcryptjs";
import { env } from "../../config/env";
import { BadRequestError, NotFoundError } from "../../utils/appError";
import { recordAuditLog } from "../audit/audit.service";
import { toSafeUser } from "../auth/auth.service";
import { SessionModel } from "../auth/session.model";
import { UserModel } from "../auth/user.model";

export async function getUserProfile(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }
  return toSafeUser(user);
}

export async function updateUserProfile(
  userId: string,
  input: { fullName?: string; avatarUrl?: string }
) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }
  if (input.fullName !== undefined) {
    user.fullName = input.fullName.trim();
  }
  if (input.avatarUrl !== undefined) {
    user.avatarUrl = input.avatarUrl || undefined;
  }
  await user.save();
  return toSafeUser(user);
}

export async function changeUserPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
  meta: { ipAddress: string; requestId?: string }
) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new BadRequestError("Current password is incorrect");
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, env.BCRYPT_ROUNDS);
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  await SessionModel.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditLog({
    actorUserId: user._id,
    action: "PASSWORD_CHANGED",
    resourceType: "User",
    resourceId: user._id.toString(),
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { changed: true };
}

export async function listUserSessions(userId: string) {
  const sessions = await SessionModel.find({
    userId,
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() }
  })
    .select("_id userAgent ipAddress createdAt expiresAt")
    .sort({ createdAt: -1 });

  return sessions.map((s) => ({
    id: s._id.toString(),
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt
  }));
}

export async function revokeUserSession(userId: string, sessionId: string) {
  const updated = await SessionModel.findOneAndUpdate(
    { _id: sessionId, userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw new NotFoundError("Active session not found");
  }
  return { revoked: true, sessionId };
}
