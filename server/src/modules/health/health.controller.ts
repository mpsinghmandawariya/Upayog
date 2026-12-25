import { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import { ServiceUnavailableError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  getDatabaseDiagnostics,
  getHealthSnapshot,
  getLivenessSnapshot,
  getReadinessSnapshot
} from "./health.service";

export const getServiceHealth = asyncHandler(async (req: Request, res: Response) => {
  const rawInclude = req.query.includeDetails as unknown;
  const includeDetails = rawInclude !== false && rawInclude !== "false";
  const snapshot = await getHealthSnapshot(includeDetails);

  const statusCode = snapshot.status === "healthy" ? 200 : 503;
  const message =
    snapshot.status === "healthy"
      ? "Platform API and database are healthy"
      : "Platform API is running, but database connectivity is degraded";

  return sendSuccess(res, statusCode, message, snapshot);
});

export const getLivenessHealth = asyncHandler(async (_req: Request, res: Response) => {
  const snapshot = await getLivenessSnapshot();
  return sendSuccess(res, 200, "Platform API process is alive", snapshot);
});

export const getReadinessHealth = asyncHandler(async (_req: Request, res: Response) => {
  const snapshot = await getReadinessSnapshot();
  if (!snapshot.ready) {
    throw new ServiceUnavailableError("Service is not ready to serve production traffic", [
      {
        field: "readiness",
        message: !snapshot.checks.database.ok
          ? "MongoDB dependency unavailable"
          : "Upload storage directory is not writable"
      }
    ]);
  }
  return sendSuccess(res, 200, "Platform API is ready for traffic", snapshot);
});

export const getDatabaseHealth = asyncHandler(async (_req: Request, res: Response) => {
  const diagnostics = await getDatabaseDiagnostics();

  if (!diagnostics.ok) {
    throw new ServiceUnavailableError("MongoDB connection is unavailable", [
      {
        field: "database",
        message: `Current connection state: ${diagnostics.status.state}`
      }
    ]);
  }

  return sendSuccess(res, 200, "MongoDB ping succeeded", diagnostics);
});
