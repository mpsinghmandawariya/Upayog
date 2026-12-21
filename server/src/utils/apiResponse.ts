import { Response } from "express";
import { ErrorDetail } from "./appError";

export interface PaginationMeta {
  page?: number;
  limit?: number;
  total?: number;
  [key: string]: unknown;
}

export interface ApiSuccessBody<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
  requestId: string;
  timestamp: string;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  error: {
    code: string;
    details?: ErrorDetail[];
  };
  requestId: string;
  timestamp: string;
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T,
  meta?: PaginationMeta
): Response<ApiSuccessBody<T>> {
  const requestId = res.locals.requestId ? String(res.locals.requestId) : "unknown";
  const body: ApiSuccessBody<T> = {
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
    requestId,
    timestamp: new Date().toISOString()
  };
  return res.status(statusCode).json(body);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: ErrorDetail[]
): Response<ApiErrorBody> {
  const requestId = res.locals.requestId ? String(res.locals.requestId) : "unknown";
  const body: ApiErrorBody = {
    success: false,
    message,
    error: {
      code,
      ...(details && details.length > 0 ? { details } : {})
    },
    requestId,
    timestamp: new Date().toISOString()
  };
  return res.status(statusCode).json(body);
}
