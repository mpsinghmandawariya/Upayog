import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError
} from "../../utils/appError";
import { generateNumericOtp, hashToken } from "../../utils/crypto";
import { recordAuditLog } from "../audit/audit.service";
import { OtpChallengeModel, OtpChannel } from "./otpChallenge.model";
import { SessionModel } from "./session.model";
import { IUser, UserModel } from "./user.model";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface SafeUserView {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  isPlatformSuperAdmin: boolean;
  avatarUrl?: string;
  createdAt: Date;
}

interface RefreshJwtPayload extends JwtPayload {
  sub: string;
  type: string;
  jti: string;
}

export function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits;
}

export function toSafeUser(user: IUser): SafeUserView {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    isEmailVerified: user.isEmailVerified,
    isMobileVerified: user.isMobileVerified,
    isPlatformSuperAdmin: user.isPlatformSuperAdmin,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt
  };
}

function signAccessToken(user: IUser): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: "access",
      email: user.email,
      tv: user.tokenVersion ?? 0
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"] }
  );
}

function signRefreshToken(user: IUser, jti: string): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: "refresh",
      jti
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: `${env.JWT_REFRESH_TTL_DAYS}d` }
  );
}

async function issueSessionTokens(
  user: IUser,
  meta: { userAgent: string; ipAddress: string },
  existingFamilyId?: string
): Promise<AuthTokens> {
  const jti = crypto.randomUUID();
  const familyId = existingFamilyId ?? crypto.randomUUID();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, jti);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await SessionModel.create({
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    tokenFamilyId: familyId,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: env.JWT_ACCESS_TTL
  };
}

async function createOtpChallenge(
  target: string,
  channel: OtpChannel,
  userId?: string
): Promise<{
  expiresAt: Date;
  deliveryChannelStatus: string;
  devOtpCode?: string;
}> {
  const otp = generateNumericOtp(6);
  const expiresAt = new Date(Date.now() + env.OTP_TTL_MINUTES * 60 * 1000);

  await OtpChallengeModel.create({
    userId,
    target: target.toLowerCase(),
    channel,
    codeHash: hashToken(otp),
    expiresAt
  });

  const providerConfigured =
    channel === "MOBILE_OTP" ? Boolean(env.SMS_PROVIDER) : Boolean(env.SMTP_HOST);

  if (!providerConfigured) {
    logger.info("OTP challenge generated using local development adapter", {
      channel,
      target,
      expiresAt: expiresAt.toISOString()
    });
  }

  return {
    expiresAt,
    deliveryChannelStatus: providerConfigured
      ? "DISPATCHED_VIA_PROVIDER"
      : "DEV_ADAPTER_NO_PROVIDER_CONFIGURED",
    ...(env.NODE_ENV !== "production" && env.ALLOW_DEV_OTP_ECHO ? { devOtpCode: otp } : {})
  };
}

export async function registerUser(
  input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
  },
  meta: { userAgent: string; ipAddress: string; requestId?: string }
) {
  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedMobile = normalizeMobile(input.mobile);

  const existing = await UserModel.findOne({
    $or: [{ email: normalizedEmail }, { mobile: normalizedMobile }]
  });
  if (existing) {
    throw new ConflictError("An account with this email or mobile number already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  const user = await UserModel.create({
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    mobile: normalizedMobile,
    passwordHash,
    lastLoginAt: new Date()
  });

  const mobileChallenge = await createOtpChallenge(
    normalizedMobile,
    "MOBILE_OTP",
    user._id.toString()
  );
  const emailChallenge = await createOtpChallenge(
    normalizedEmail,
    "EMAIL_VERIFY",
    user._id.toString()
  );

  const tokens = await issueSessionTokens(user, meta);

  await recordAuditLog({
    actorUserId: user._id,
    action: "USER_REGISTERED",
    resourceType: "User",
    resourceId: user._id.toString(),
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return {
    user: toSafeUser(user),
    tokens,
    verification: {
      mobileOtp: mobileChallenge,
      emailVerification: emailChallenge
    }
  };
}

export async function loginUser(
  input: { identifier: string; password: string },
  meta: { userAgent: string; ipAddress: string; requestId?: string }
) {
  const trimmed = input.identifier.trim();
  const isEmail = trimmed.includes("@");
  const query = isEmail
    ? { email: trimmed.toLowerCase() }
    : { mobile: normalizeMobile(trimmed) };

  const user = await UserModel.findOne(query);
  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (!user.isActive) {
    throw new UnauthorizedError("Your account has been suspended. Contact support.");
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueSessionTokens(user, meta);

  await recordAuditLog({
    actorUserId: user._id,
    action: "USER_LOGGED_IN",
    resourceType: "User",
    resourceId: user._id.toString(),
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return {
    user: toSafeUser(user),
    tokens
  };
}

export async function sendVerificationOtp(input: {
  target: string;
  channel: "MOBILE_OTP" | "EMAIL_VERIFY";
}) {
  const target =
    input.channel === "MOBILE_OTP"
      ? normalizeMobile(input.target)
      : input.target.trim().toLowerCase();

  const query = input.channel === "MOBILE_OTP" ? { mobile: target } : { email: target };
  const user = await UserModel.findOne(query);
  if (!user) {
    throw new NotFoundError("No registered user matches the provided target");
  }

  const challenge = await createOtpChallenge(target, input.channel, user._id.toString());
  return {
    target,
    channel: input.channel,
    ...challenge
  };
}

export async function verifyOtpCode(
  input: { target: string; channel: "MOBILE_OTP" | "EMAIL_VERIFY"; otp: string },
  meta: { requestId?: string; ipAddress: string }
) {
  const target =
    input.channel === "MOBILE_OTP"
      ? normalizeMobile(input.target)
      : input.target.trim().toLowerCase();

  const challenge = await OtpChallengeModel.findOne({
    target,
    channel: input.channel,
    consumedAt: { $exists: false }
  }).sort({ createdAt: -1 });

  if (!challenge) {
    throw new BadRequestError("No active verification challenge found");
  }
  if (challenge.expiresAt.getTime() < Date.now()) {
    throw new BadRequestError("Verification code has expired");
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    throw new BadRequestError("Maximum verification attempts exceeded. Request a new code.");
  }

  if (challenge.codeHash !== hashToken(input.otp)) {
    challenge.attempts += 1;
    await challenge.save();
    throw new BadRequestError("Invalid verification code");
  }

  challenge.consumedAt = new Date();
  await challenge.save();

  const query = input.channel === "MOBILE_OTP" ? { mobile: target } : { email: target };
  const user = await UserModel.findOne(query);
  if (!user) {
    throw new NotFoundError("User account not found");
  }

  if (input.channel === "MOBILE_OTP") {
    user.isMobileVerified = true;
  } else {
    user.isEmailVerified = true;
  }
  await user.save();

  await recordAuditLog({
    actorUserId: user._id,
    action: input.channel === "MOBILE_OTP" ? "MOBILE_VERIFIED" : "EMAIL_VERIFIED",
    resourceType: "User",
    resourceId: user._id.toString(),
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return toSafeUser(user);
}

export async function requestPasswordReset(identifier: string) {
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes("@");
  const query = isEmail
    ? { email: trimmed.toLowerCase() }
    : { mobile: normalizeMobile(trimmed) };

  const user = await UserModel.findOne(query);
  if (!user) {
    return {
      accepted: true,
      message: "If an account exists, a password reset code has been generated."
    };
  }

  const target = isEmail ? user.email : user.mobile;
  const challenge = await createOtpChallenge(target, "PASSWORD_RESET", user._id.toString());

  return {
    accepted: true,
    target,
    ...challenge
  };
}

export async function resetUserPassword(
  input: { identifier: string; otp: string; newPassword: string },
  meta: { requestId?: string; ipAddress: string }
) {
  const trimmed = input.identifier.trim();
  const isEmail = trimmed.includes("@");
  const target = isEmail ? trimmed.toLowerCase() : normalizeMobile(trimmed);

  const challenge = await OtpChallengeModel.findOne({
    target,
    channel: "PASSWORD_RESET",
    consumedAt: { $exists: false }
  }).sort({ createdAt: -1 });

  if (!challenge || challenge.expiresAt.getTime() < Date.now()) {
    throw new BadRequestError("Password reset code is invalid or expired");
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    throw new BadRequestError("Maximum attempts exceeded");
  }
  if (challenge.codeHash !== hashToken(input.otp)) {
    challenge.attempts += 1;
    await challenge.save();
    throw new BadRequestError("Invalid password reset code");
  }

  const user = await UserModel.findOne(isEmail ? { email: target } : { mobile: target });
  if (!user) {
    throw new NotFoundError("User account not found");
  }

  challenge.consumedAt = new Date();
  await challenge.save();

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
    action: "PASSWORD_RESET",
    resourceType: "User",
    resourceId: user._id.toString(),
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { reset: true };
}

export async function rotateRefreshSession(
  rawRefreshToken: string,
  meta: { userAgent: string; ipAddress: string }
) {
  let decoded: RefreshJwtPayload;
  try {
    decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as RefreshJwtPayload;
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  if (decoded.type !== "refresh" || !decoded.sub) {
    throw new UnauthorizedError("Invalid refresh token type");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingSession = await SessionModel.findOne({ refreshTokenHash: tokenHash });

  if (!existingSession) {
    throw new UnauthorizedError("Session not found");
  }

  if (existingSession.revokedAt) {
    // Refresh token reuse detection: revoke entire token family
    await SessionModel.updateMany(
      { tokenFamilyId: existingSession.tokenFamilyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    throw new UnauthorizedError("Refresh token reuse detected. Please log in again.");
  }

  if (existingSession.expiresAt.getTime() < Date.now()) {
    throw new UnauthorizedError("Session has expired");
  }

  const user = await UserModel.findById(existingSession.userId);
  if (!user || !user.isActive) {
    throw new UnauthorizedError("User account is inactive");
  }

  const newTokens = await issueSessionTokens(user, meta, existingSession.tokenFamilyId);
  existingSession.revokedAt = new Date();
  existingSession.replacedByTokenHash = hashToken(newTokens.refreshToken);
  await existingSession.save();

  return {
    user: toSafeUser(user),
    tokens: newTokens
  };
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }
  await SessionModel.updateOne(
    { refreshTokenHash: hashToken(rawRefreshToken), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await Promise.all([
    SessionModel.updateMany(
      { userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    ),
    UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } })
  ]);
}
