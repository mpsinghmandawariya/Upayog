import { Request, Response } from "express";
import { getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  createOrganization,
  getOrganizationById,
  listUserOrganizations,
  updateOrganization
} from "./organizations.service";

export const listOrganizationsController = asyncHandler(async (req: Request, res: Response) => {
  const organizations = await listUserOrganizations(req.authUser!.id);
  return sendSuccess(res, 200, "Organizations retrieved", { organizations });
});

export const createOrganizationController = asyncHandler(async (req: Request, res: Response) => {
  const organization = await createOrganization(req.authUser!.id, req.body, {
    ipAddress: getRequestIp(req),
    requestId: res.locals.requestId ? String(res.locals.requestId) : undefined
  });
  return sendSuccess(res, 201, "Organization created successfully", { organization });
});

export const getOrganizationController = asyncHandler(async (req: Request, res: Response) => {
  const organization = await getOrganizationById(
    req.authUser!.id,
    String(req.params.organizationId)
  );
  return sendSuccess(res, 200, "Organization retrieved", { organization });
});

export const updateOrganizationController = asyncHandler(async (req: Request, res: Response) => {
  const organization = await updateOrganization(
    req.authUser!.id,
    String(req.params.organizationId),
    req.body
  );
  return sendSuccess(res, 200, "Organization updated", { organization });
});
