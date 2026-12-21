import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { UserModel } from "../modules/auth/user.model";
import { ForbiddenError, UnauthorizedError } from "../utils/appError";

interface AccessTokenPayload extends JwtPayload {
  sub: string;
  type: string;
  tv?: number;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.header("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing or malformed Bearer authorization header");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError("Empty access token");
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      throw new UnauthorizedError("Invalid or expired access token");
    }

    if (decoded.type !== "access" || !decoded.sub) {
      throw new UnauthorizedError("Invalid token type");
    }

    const user = await UserModel.findById(decoded.sub).select(
      "_id fullName email mobile isActive isPlatformSuperAdmin tokenVersion"
    );

    if (!user || !user.isActive) {
      throw new UnauthorizedError("User account is inactive or no longer exists");
    }

    if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new UnauthorizedError("Session invalidated after password change or logout-all");
    }

    req.authUser = {
      id: user._id.toString(),
      email: user.email,
      mobile: user.mobile,
      fullName: user.fullName,
      isPlatformSuperAdmin: user.isPlatformSuperAdmin
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(new UnauthorizedError("Authentication required"));
    return;
  }
  if (!req.authUser.isPlatformSuperAdmin) {
    next(new ForbiddenError("Platform Super-Admin privileges required"));
    return;
  }
  next();
}
