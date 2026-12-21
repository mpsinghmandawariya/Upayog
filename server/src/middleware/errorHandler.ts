import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { AppError, ErrorDetail, NotFoundError } from "../utils/appError";
import { sendError } from "../utils/apiResponse";

interface MongoDuplicateError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

function isSyntaxJsonError(err: unknown): err is SyntaxError & { status?: number } {
  return err instanceof SyntaxError && "body" in err;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response {
  const requestId = res.locals.requestId ? String(res.locals.requestId) : "unknown";

  if (err instanceof AppError) {
    if (!err.isOperational || err.statusCode >= 500) {
      logger.error(err.message, {
        requestId,
        code: err.code,
        path: req.originalUrl,
        method: req.method
      });
    }
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message
    }));
    return sendError(res, 400, "VALIDATION_ERROR", "Validation failed", details);
  }

  if (isSyntaxJsonError(err)) {
    return sendError(res, 400, "INVALID_JSON", "Malformed JSON request payload");
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details: ErrorDetail[] = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message
    }));
    return sendError(res, 400, "DATABASE_VALIDATION_ERROR", "Database validation failed", details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, "INVALID_IDENTIFIER", `Invalid ${err.path}: ${String(err.value)}`);
  }

  const mongoErr = err as MongoDuplicateError;
  if (mongoErr && mongoErr.code === 11000) {
    const duplicateFields = mongoErr.keyValue ? Object.keys(mongoErr.keyValue) : [];
    const details: ErrorDetail[] = duplicateFields.map((field) => ({
      field,
      message: `${field} already exists`
    }));
    return sendError(res, 409, "DUPLICATE_RESOURCE", "Duplicate record conflict", details);
  }

  const message = err instanceof Error ? err.message : "Unexpected internal server error";
  logger.error("Unhandled server exception", {
    requestId,
    path: req.originalUrl,
    method: req.method,
    error: message,
    ...(env.NODE_ENV === "development" && err instanceof Error ? { stack: err.stack } : {})
  });

  const clientMessage =
    env.NODE_ENV === "production" ? "An unexpected internal error occurred" : message;
  return sendError(res, 500, "INTERNAL_SERVER_ERROR", clientMessage);
}
