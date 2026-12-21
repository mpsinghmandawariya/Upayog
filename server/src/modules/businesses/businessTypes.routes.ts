import { Request, Response, Router } from "express";
import { BUSINESS_CATEGORIES } from "../../config/businessCatalog";
import { getDefaultIndustrySettings } from "../../config/permissions";
import { sendSuccess } from "../../utils/apiResponse";

const businessTypesRouter = Router();

businessTypesRouter.get("/", (_req: Request, res: Response) => {
  const businessTypes = BUSINESS_CATEGORIES.map((category) => ({
    ...category,
    defaultIndustrySettings: getDefaultIndustrySettings(category.code)
  }));
  return sendSuccess(res, 200, "Business types retrieved", { businessTypes });
});

export { businessTypesRouter };
