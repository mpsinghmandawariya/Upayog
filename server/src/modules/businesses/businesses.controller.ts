import { Request, Response } from "express";
import { getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  archiveBusiness,
  createBusiness,
  getActiveBusinessDetails,
  listAccessibleBusinesses,
  switchBusiness,
  updateBusinessConfiguration,
  updateBusinessDetails
} from "./businesses.service";

export const listBusinessesController = asyncHandler(async (req: Request, res: Response) => {
  const businesses = await listAccessibleBusinesses(req.authUser!.id);
  return sendSuccess(res, 200, "Accessible businesses retrieved", { businesses });
});

export const createBusinessController = asyncHandler(async (req: Request, res: Response) => {
  const result = await createBusiness(req.authUser!.id, req.body, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 201, "Business created successfully", result);
});

export const getBusinessController = asyncHandler(async (req: Request, res: Response) => {
  const details = await getActiveBusinessDetails(
    String(req.params.businessId),
    req.authUser!.id
  );
  return sendSuccess(res, 200, "Business details retrieved", details);
});

export const switchBusinessController = asyncHandler(async (req: Request, res: Response) => {
  const details = await switchBusiness(String(req.params.businessId), req.authUser!.id, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 200, "Switched active business", details);
});

export const updateBusinessController = asyncHandler(async (req: Request, res: Response) => {
  const business = await updateBusinessDetails(req.tenant!.businessId, req.body);
  return sendSuccess(res, 200, "Business updated", { business });
});

export const updateBusinessConfigController = asyncHandler(async (req: Request, res: Response) => {
  const configuration = await updateBusinessConfiguration(req.tenant!.businessId, req.body);
  return sendSuccess(res, 200, "Business configuration updated", { configuration });
});

export const archiveBusinessController = asyncHandler(async (req: Request, res: Response) => {
  const result = await archiveBusiness(req.tenant!.businessId, req.authUser!.id);
  return sendSuccess(res, 200, "Business archived", result);
});
