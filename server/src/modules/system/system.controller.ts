import { Request, Response } from "express";
import { BusinessCategoryCode } from "../../config/businessCatalog";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { getPlatformMetadata } from "./system.service";

export const getSystemMeta = asyncHandler(async (req: Request, res: Response) => {
  const category = req.query.category as BusinessCategoryCode | undefined;
  const metadata = getPlatformMetadata(category);

  return sendSuccess(res, 200, "Platform metadata retrieved successfully", metadata);
});
