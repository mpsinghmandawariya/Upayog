import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { computeBpsAmount, multiplyRoundHalfUp } from "../../utils/money";
import { GoldRateModel, IJewelleryItem, JewelleryCatalogueModel, JewelleryItemModel } from "./jewellery.model";

const createRateSchema = z.object({
  metalType: z.enum(["GOLD", "SILVER", "PLATINUM"]).default("GOLD"),
  purity: z.string().trim().min(2).max(20).toUpperCase(),
  ratePerGramPaise: z.coerce.number().int().positive(),
  effectiveDate: z.string().datetime().optional()
});

const createJewelleryItemSchema = z.object({
  name: z.string().trim().min(2).max(160),
  metalType: z.enum(["GOLD", "SILVER", "DIAMOND", "PLATINUM", "OTHER"]).default("GOLD"),
  purity: z.string().trim().min(2).max(20).toUpperCase(),
  carat: z.coerce.number().min(1).max(24).optional(),
  grossWeightMg: z.coerce.number().int().positive(),
  stoneWeightMg: z.coerce.number().int().min(0).default(0),
  makingChargeType: z.enum(["PER_GRAM", "FLAT", "PERCENT"]).default("PER_GRAM"),
  makingChargeValue: z.coerce.number().int().min(0).default(0),
  wastageBps: z.coerce.number().int().min(0).max(5000).default(0),
  huid: z.string().trim().max(20).optional(),
  photos: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (v) => v.startsWith("/uploads/") || /^https?:\/\/.+/i.test(v),
          "Invalid photo URL"
        )
    )
    .default([]),
  quantity: z.coerce.number().int().min(1).default(1)
});

const createCatalogueSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).optional(),
  itemIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).min(1),
  showIndicativePrice: z.boolean().default(true)
});

export function computeJewelleryValuation(
  item: Pick<
    IJewelleryItem,
    "netWeightMg" | "makingChargeType" | "makingChargeValue" | "wastageBps" | "metalType" | "purity"
  >,
  ratePerGramPaise: number
) {
  const metalBasePaise = multiplyRoundHalfUp(ratePerGramPaise, item.netWeightMg, 1000);
  const wastagePaise = computeBpsAmount(metalBasePaise, item.wastageBps);
  let makingChargePaise = 0;

  if (item.makingChargeType === "PER_GRAM") {
    makingChargePaise = multiplyRoundHalfUp(item.makingChargeValue, item.netWeightMg, 1000);
  } else if (item.makingChargeType === "FLAT") {
    makingChargePaise = item.makingChargeValue;
  } else {
    makingChargePaise = computeBpsAmount(metalBasePaise, item.makingChargeValue);
  }

  const taxablePaise = metalBasePaise + wastagePaise + makingChargePaise;
  // Standard Indian GST on gold/jewellery is 3% (300 bps)
  const gstPaise = computeBpsAmount(taxablePaise, 300);

  return {
    ratePerGramPaise,
    metalBasePaise,
    wastagePaise,
    makingChargePaise,
    taxablePaise,
    gstPaise,
    totalIndicativePaise: taxablePaise + gstPaise
  };
}

const jewelleryRouter = Router();

// Public customer-facing catalogue link (no login required for published catalogues)
jewelleryRouter.get(
  "/catalogues/public/:slug",
  asyncHandler(async (req: Request, res: Response) => {
    const catalogue = await JewelleryCatalogueModel.findOne({
      slug: String(req.params.slug).toLowerCase(),
      isPublished: true
    }).populate("itemIds");

    if (!catalogue) {
      throw new NotFoundError("Published jewellery catalogue not found");
    }

    const latestRates = await GoldRateModel.find({ businessId: catalogue.businessId })
      .sort({ effectiveDate: -1 })
      .limit(20);

    const rateLookup = new Map<string, number>();
    for (const r of latestRates) {
      const key = `${r.metalType}:${r.purity}`;
      if (!rateLookup.has(key)) rateLookup.set(key, r.ratePerGramPaise);
    }

    const items = (catalogue.itemIds as unknown as IJewelleryItem[]).map((item) => {
      const key = `${item.metalType}:${item.purity}`;
      const rate = rateLookup.get(key) ?? 0;
      const valuation =
        catalogue.showIndicativePrice && rate > 0 ? computeJewelleryValuation(item, rate) : null;
      return {
        id: item._id.toString(),
        itemCode: item.itemCode,
        name: item.name,
        metalType: item.metalType,
        purity: item.purity,
        netWeightMg: item.netWeightMg,
        grossWeightMg: item.grossWeightMg,
        huid: item.huid,
        photos: item.photos,
        valuation
      };
    });

    return sendSuccess(res, 200, "Public jewellery catalogue loaded", {
      catalogue: {
        title: catalogue.title,
        description: catalogue.description,
        slug: catalogue.slug,
        showIndicativePrice: catalogue.showIndicativePrice
      },
      items
    });
  })
);

jewelleryRouter.use(requireAuth, requireTenant);

jewelleryRouter.get(
  "/rates",
  requirePermission("jewellery:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const rates = await GoldRateModel.find({ businessId: req.tenant!.businessId })
      .sort({ effectiveDate: -1, createdAt: -1 })
      .limit(100);
    return sendSuccess(res, 200, "Metal rates retrieved", { rates });
  })
);

jewelleryRouter.post(
  "/rates",
  requirePermission("jewellery:rates"),
  validateRequest({ body: createRateSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const rate = await GoldRateModel.create({
      businessId: req.tenant!.businessId,
      metalType: req.body.metalType,
      purity: req.body.purity,
      ratePerGramPaise: req.body.ratePerGramPaise,
      effectiveDate: req.body.effectiveDate ? new Date(req.body.effectiveDate) : new Date(),
      updatedByUserId: req.authUser!.id
    });
    return sendSuccess(res, 201, "Metal rate updated", { rate });
  })
);

jewelleryRouter.get(
  "/items",
  requirePermission("jewellery:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const [items, rates] = await Promise.all([
      JewelleryItemModel.find({ businessId: req.tenant!.businessId, isDeleted: false }).sort({
        createdAt: -1
      }),
      GoldRateModel.find({ businessId: req.tenant!.businessId }).sort({ effectiveDate: -1 }).limit(30)
    ]);

    const rateLookup = new Map<string, number>();
    for (const r of rates) {
      const key = `${r.metalType}:${r.purity}`;
      if (!rateLookup.has(key)) rateLookup.set(key, r.ratePerGramPaise);
    }

    const enriched = items.map((item) => {
      const rate = rateLookup.get(`${item.metalType}:${item.purity}`) ?? 0;
      return {
        ...item.toObject(),
        valuation: rate > 0 ? computeJewelleryValuation(item, rate) : null
      };
    });

    return sendSuccess(res, 200, "Jewellery items retrieved", { items: enriched });
  })
);

jewelleryRouter.post(
  "/items",
  requirePermission("jewellery:write"),
  validateRequest({ body: createJewelleryItemSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createJewelleryItemSchema>;
    if (body.stoneWeightMg >= body.grossWeightMg) {
      throw new BadRequestError("Stone weight must be less than gross weight");
    }
    const netWeightMg = body.grossWeightMg - body.stoneWeightMg;
    const itemCode = `JWL-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const item = await JewelleryItemModel.create({
      ...body,
      businessId: req.tenant!.businessId,
      itemCode,
      netWeightMg
    });

    return sendSuccess(res, 201, "Jewellery item added", { item });
  })
);

jewelleryRouter.post(
  "/items/:itemId/mark-sold",
  requirePermission("jewellery:write"),
  asyncHandler(async (req: Request, res: Response) => {
    const item = await JewelleryItemModel.findOne({
      _id: req.params.itemId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!item) throw new NotFoundError("Jewellery item not found");
    item.isSold = true;
    item.quantity = 0;
    await item.save();
    return sendSuccess(res, 200, "Jewellery item marked sold", { item });
  })
);

jewelleryRouter.get(
  "/catalogues",
  requirePermission("jewellery:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const catalogues = await JewelleryCatalogueModel.find({
      businessId: req.tenant!.businessId
    }).sort({ createdAt: -1 });
    return sendSuccess(res, 200, "Catalogues retrieved", { catalogues });
  })
);

jewelleryRouter.post(
  "/catalogues",
  requirePermission("jewellery:write"),
  validateRequest({ body: createCatalogueSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createCatalogueSchema>;
    const validCount = await JewelleryItemModel.countDocuments({
      _id: { $in: body.itemIds },
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (validCount !== body.itemIds.length) {
      throw new BadRequestError("One or more items do not belong to this business");
    }

    const slug = `${body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${crypto.randomBytes(2).toString("hex")}`;

    const catalogue = await JewelleryCatalogueModel.create({
      businessId: req.tenant!.businessId,
      slug,
      title: body.title,
      description: body.description,
      itemIds: body.itemIds,
      showIndicativePrice: body.showIndicativePrice,
      isPublished: true
    });

    const shareUrl = `/api/v1/jewellery/catalogues/public/${catalogue.slug}`;
    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
      `View our latest jewellery catalogue (${catalogue.title}): ${shareUrl}`
    )}`;

    return sendSuccess(res, 201, "Jewellery catalogue created", {
      catalogue,
      publicPath: shareUrl,
      whatsappShareUrl
    });
  })
);

export { jewelleryRouter };
