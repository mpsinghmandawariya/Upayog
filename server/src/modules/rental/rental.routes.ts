import crypto from "crypto";
import { Request, Response, Router } from "express";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { PAYMENT_MODES, RENTAL_ASSET_CATEGORIES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { encryptSensitive, maskSensitive } from "../../utils/crypto";
import { runInTransaction } from "../../utils/transaction";
import { postBalancedJournalEntry } from "../accounting/accounting.service";
import { createGatewayOrderAdapter } from "../payments/payments.service";
import {
  MaintenanceRecordModel,
  RentalAgreementModel,
  RentalAssetModel,
  RentPaymentModel,
  RentScheduleModel,
  TenantModel
} from "./rental.model";

const mediaUrlSchema = z
  .string()
  .trim()
  .refine((v) => v.startsWith("/uploads/") || /^https?:\/\/.+/i.test(v), "Invalid image URL");

const createAssetSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum(RENTAL_ASSET_CATEGORIES),
  description: z.string().trim().max(500).optional(),
  photoUrls: z.array(mediaUrlSchema).default([]),
  addressOrLocation: z.string().trim().min(2).max(300),
  ownerName: z.string().trim().min(2).max(120),
  ownerMobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
  registrationOrSerialNo: z.string().trim().max(80).optional(),
  defaultMonthlyRentPaise: z.coerce.number().int().min(0),
  defaultSecurityDepositPaise: z.coerce.number().int().min(0).default(0)
});

const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(140),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  idType: z.string().trim().max(40).optional(),
  idNumber: z.string().trim().max(40).optional(),
  kycVerified: z.boolean().default(false)
});

const createAgreementSchema = z.object({
  assetId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  tenantId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  rentAmountPaise: z.coerce.number().int().positive(),
  securityDepositPaise: z.coerce.number().int().min(0).default(0),
  depositPaidPaise: z.coerce.number().int().min(0).default(0),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  paymentFrequency: z.enum(["MONTHLY", "CUSTOM_DAYS"]).default("MONTHLY"),
  customCycleDays: z.coerce.number().int().min(1).max(365).optional(),
  dueDayOfMonth: z.coerce.number().int().min(1).max(28).default(5),
  lateFeeBps: z.coerce.number().int().min(0).max(5000).default(200),
  graceDays: z.coerce.number().int().min(0).max(30).default(5),
  documentUrls: z.array(mediaUrlSchema).default([])
});

const payRentSchema = z.object({
  scheduleId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  amountPaise: z.coerce.number().int().positive(),
  lateFeePaise: z.coerce.number().int().min(0).default(0),
  paymentMode: z.enum(PAYMENT_MODES).default("UPI"),
  notes: z.string().trim().max(300).optional()
});

const maintenanceSchema = z.object({
  assetId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(400).optional(),
  costPaise: z.coerce.number().int().min(0).default(0),
  status: z.enum(["OPEN", "COMPLETED"]).default("OPEN")
});

function buildRentSchedules(input: {
  businessId: string;
  agreementId: string;
  assetId: string;
  tenantId: string;
  startDate: Date;
  endDate: Date;
  rentAmountPaise: number;
  paymentFrequency: "MONTHLY" | "CUSTOM_DAYS";
  customCycleDays?: number;
  dueDayOfMonth: number;
}) {
  const schedules = [];
  if (input.paymentFrequency === "CUSTOM_DAYS") {
    const stepDays = input.customCycleDays ?? 30;
    let cursor = new Date(input.startDate);
    let idx = 1;
    while (cursor <= input.endDate && idx <= 60) {
      schedules.push({
        businessId: input.businessId,
        agreementId: input.agreementId,
        assetId: input.assetId,
        tenantId: input.tenantId,
        periodLabel: `Cycle ${idx}`,
        dueDate: new Date(cursor),
        rentAmountPaise: input.rentAmountPaise,
        lateFeePaise: 0,
        paidPaise: 0,
        status: "PENDING" as const
      });
      cursor = new Date(cursor.getTime() + stepDays * 24 * 60 * 60 * 1000);
      idx += 1;
    }
    return schedules;
  }

  const cursor = new Date(input.startDate.getFullYear(), input.startDate.getMonth(), 1);
  let count = 0;
  while (cursor <= input.endDate && count < 60) {
    const dueDate = new Date(cursor.getFullYear(), cursor.getMonth(), input.dueDayOfMonth);
    const periodLabel = dueDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    schedules.push({
      businessId: input.businessId,
      agreementId: input.agreementId,
      assetId: input.assetId,
      tenantId: input.tenantId,
      periodLabel,
      dueDate,
      rentAmountPaise: input.rentAmountPaise,
      lateFeePaise: 0,
      paidPaise: 0,
      status: "PENDING" as const
    });
    cursor.setMonth(cursor.getMonth() + 1);
    count += 1;
  }

  return schedules;
}

const rentalRouter = Router();
rentalRouter.use(requireAuth, requireTenant);

// Assets
rentalRouter.get(
  "/assets",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const assets = await RentalAssetModel.find({
      businessId: req.tenant!.businessId,
      isDeleted: false
    }).sort({ createdAt: -1 });
    return sendSuccess(res, 200, "Rental assets retrieved", { assets });
  })
);

rentalRouter.post(
  "/assets",
  requirePermission("rental:manage"),
  validateRequest({ body: createAssetSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const assetCode = `AST-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const asset = await RentalAssetModel.create({
      ...req.body,
      businessId: req.tenant!.businessId,
      assetCode
    });
    return sendSuccess(res, 201, "Rental asset registered", { asset });
  })
);

// Tenants
rentalRouter.get(
  "/tenants",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const tenants = await TenantModel.find({
      businessId: req.tenant!.businessId,
      isDeleted: false
    })
      .select("-idNumberEncrypted")
      .sort({ createdAt: -1 });
    return sendSuccess(res, 200, "Tenants retrieved", { tenants });
  })
);

rentalRouter.post(
  "/tenants",
  requirePermission("rental:manage"),
  validateRequest({ body: createTenantSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createTenantSchema>;
    const tenantCode = `TEN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const tenant = await TenantModel.create({
      businessId: req.tenant!.businessId,
      tenantCode,
      name: body.name,
      mobile: body.mobile,
      email: body.email || undefined,
      address: body.address,
      idType: body.idType,
      idNumberEncrypted: body.idNumber ? encryptSensitive(body.idNumber) : undefined,
      idNumberMasked: body.idNumber ? maskSensitive(body.idNumber) : undefined,
      kycVerified: body.kycVerified
    });
    return sendSuccess(res, 201, "Tenant registered", { tenant });
  })
);

// Agreements & Schedules
rentalRouter.get(
  "/agreements",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const agreements = await RentalAgreementModel.find({
      businessId: req.tenant!.businessId
    })
      .populate("assetId", "name assetCode category addressOrLocation")
      .populate("tenantId", "name tenantCode mobile")
      .sort({ createdAt: -1 });
    return sendSuccess(res, 200, "Rental agreements retrieved", { agreements });
  })
);

rentalRouter.get(
  "/agreements/:agreementId/schedules",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const schedules = await RentScheduleModel.find({
      businessId: req.tenant!.businessId,
      agreementId: req.params.agreementId
    }).sort({ dueDate: 1 });
    return sendSuccess(res, 200, "Rent schedules retrieved", { schedules });
  })
);

rentalRouter.post(
  "/agreements",
  requirePermission("rental:manage"),
  validateRequest({ body: createAgreementSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createAgreementSchema>;
    const businessId = req.tenant!.businessId;
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
      throw new BadRequestError("Valid agreement start and end dates are required");
    }

    const result = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const [asset, tenant] = await Promise.all([
        RentalAssetModel.findOne({ _id: body.assetId, businessId, isDeleted: false }, null, opts),
        TenantModel.findOne({ _id: body.tenantId, businessId, isDeleted: false }, null, opts)
      ]);
      if (!asset) throw new NotFoundError("Rental asset not found");
      if (!tenant) throw new NotFoundError("Tenant not found");
      if (asset.availabilityStatus === "RENTED") {
        throw new ConflictError("Asset is currently under an active rental agreement");
      }

      const agreementNumber = `AGR-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`;

      const [agreement] = await RentalAgreementModel.create(
        [
          {
            businessId,
            agreementNumber,
            assetId: asset._id,
            tenantId: tenant._id,
            rentAmountPaise: body.rentAmountPaise,
            securityDepositPaise: body.securityDepositPaise,
            depositPaidPaise: body.depositPaidPaise,
            startDate,
            endDate,
            paymentFrequency: body.paymentFrequency,
            customCycleDays: body.customCycleDays,
            dueDayOfMonth: body.dueDayOfMonth,
            lateFeeBps: body.lateFeeBps,
            graceDays: body.graceDays,
            documentUrls: body.documentUrls,
            status: "ACTIVE",
            createdByUserId: req.authUser!.id
          }
        ],
        opts
      );

      asset.availabilityStatus = "RENTED";
      await asset.save(opts);

      const scheduleRows = buildRentSchedules({
        businessId,
        agreementId: agreement!._id.toString(),
        assetId: asset._id.toString(),
        tenantId: tenant._id.toString(),
        startDate,
        endDate,
        rentAmountPaise: body.rentAmountPaise,
        paymentFrequency: body.paymentFrequency,
        customCycleDays: body.customCycleDays,
        dueDayOfMonth: body.dueDayOfMonth
      });

      const schedules =
        scheduleRows.length > 0 ? await RentScheduleModel.create(scheduleRows, opts) : [];

      if (body.depositPaidPaise > 0) {
        await postBalancedJournalEntry({
          businessId,
          referenceType: "SECURITY_DEPOSIT",
          referenceId: agreement!._id.toString(),
          narration: `Security deposit held for ${agreementNumber}`,
          createdByUserId: req.authUser!.id,
          lines: [
            { accountCode: "1010", debitPaise: body.depositPaidPaise },
            { accountCode: "2200", creditPaise: body.depositPaidPaise }
          ],
          session
        });
      }

      return { agreement, schedulesCount: schedules.length, schedules };
    });

    return sendSuccess(res, 201, "Rental agreement created and schedules generated", result);
  })
);

rentalRouter.post(
  "/agreements/:agreementId/renew",
  requirePermission("rental:manage"),
  asyncHandler(async (req: Request, res: Response) => {
    const newEndDate = new Date(String(req.body?.endDate ?? ""));
    if (Number.isNaN(newEndDate.getTime())) {
      throw new BadRequestError("Valid new endDate is required");
    }

    const oldAgreement = await RentalAgreementModel.findOne({
      _id: req.params.agreementId,
      businessId: req.tenant!.businessId
    });
    if (!oldAgreement) throw new NotFoundError("Agreement not found");

    const nextRent = req.body?.rentAmountPaise
      ? Number(req.body.rentAmountPaise)
      : oldAgreement.rentAmountPaise;
    const newStart = new Date(oldAgreement.endDate.getTime() + 24 * 60 * 60 * 1000);
    if (newEndDate <= newStart) {
      throw new BadRequestError("Renewal endDate must be after previous agreement endDate");
    }

    oldAgreement.status = "RENEWED";
    await oldAgreement.save();

    const agreementNumber = `AGR-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const renewed = await RentalAgreementModel.create({
      businessId: oldAgreement.businessId,
      agreementNumber,
      assetId: oldAgreement.assetId,
      tenantId: oldAgreement.tenantId,
      rentAmountPaise: nextRent,
      securityDepositPaise: oldAgreement.securityDepositPaise,
      depositPaidPaise: oldAgreement.depositPaidPaise,
      startDate: newStart,
      endDate: newEndDate,
      paymentFrequency: oldAgreement.paymentFrequency,
      customCycleDays: oldAgreement.customCycleDays,
      dueDayOfMonth: oldAgreement.dueDayOfMonth,
      lateFeeBps: oldAgreement.lateFeeBps,
      graceDays: oldAgreement.graceDays,
      status: "ACTIVE",
      renewedFromAgreementId: oldAgreement._id,
      createdByUserId: req.authUser!.id
    });

    const scheduleRows = buildRentSchedules({
      businessId: req.tenant!.businessId,
      agreementId: renewed._id.toString(),
      assetId: renewed.assetId.toString(),
      tenantId: renewed.tenantId.toString(),
      startDate: newStart,
      endDate: newEndDate,
      rentAmountPaise: nextRent,
      paymentFrequency: renewed.paymentFrequency,
      customCycleDays: renewed.customCycleDays,
      dueDayOfMonth: renewed.dueDayOfMonth
    });
    const schedules = scheduleRows.length > 0 ? await RentScheduleModel.create(scheduleRows) : [];

    return sendSuccess(res, 201, "Rental agreement renewed", {
      agreement: renewed,
      schedulesCount: schedules.length
    });
  })
);

rentalRouter.post(
  "/agreements/:agreementId/terminate",
  requirePermission("rental:manage"),
  asyncHandler(async (req: Request, res: Response) => {
    const agreement = await RentalAgreementModel.findOne({
      _id: req.params.agreementId,
      businessId: req.tenant!.businessId
    });
    if (!agreement) throw new NotFoundError("Agreement not found");

    agreement.status = "TERMINATED";
    agreement.terminationReason = req.body?.reason ? String(req.body.reason) : "Terminated by owner";
    await agreement.save();

    await RentalAssetModel.updateOne(
      { _id: agreement.assetId },
      { $set: { availabilityStatus: "AVAILABLE" } }
    );

    return sendSuccess(res, 200, "Rental agreement terminated and asset released", { agreement });
  })
);

rentalRouter.get(
  "/agreements/:agreementId/pdf",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const agreement = await RentalAgreementModel.findOne({
      _id: req.params.agreementId,
      businessId: req.tenant!.businessId
    })
      .populate("assetId")
      .populate("tenantId");
    if (!agreement) throw new NotFoundError("Agreement not found");

    const asset = agreement.assetId as unknown as { name: string; addressOrLocation: string; category: string };
    const tenant = agreement.tenantId as unknown as { name: string; mobile: string };

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 45, size: "A4" });
      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.fontSize(18).text("RENTAL AGREEMENT SUMMARY", { align: "center" });
      doc.moveDown(1);
      doc.fontSize(11).text(`Agreement #: ${agreement.agreementNumber}`);
      doc.text(`Asset: ${asset.name} (${asset.category})`);
      doc.text(`Location / Identifier: ${asset.addressOrLocation}`);
      doc.text(`Tenant: ${tenant.name} (${tenant.mobile})`);
      doc.text(`Monthly Rent: INR ${(agreement.rentAmountPaise / 100).toFixed(2)}`);
      doc.text(`Security Deposit: INR ${(agreement.securityDepositPaise / 100).toFixed(2)}`);
      doc.text(`Start Date: ${agreement.startDate.toISOString().slice(0, 10)}`);
      doc.text(`End Date: ${agreement.endDate.toISOString().slice(0, 10)}`);
      doc.text(`Status: ${agreement.status}`);
      doc.moveDown(2);
      doc.fontSize(9).fillColor("#666666").text("Generated by Upayog Rental Management");
      doc.end();
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${agreement.agreementNumber}.pdf"`);
    return res.status(200).send(pdfBuffer);
  })
);

// Rent collection & online gateway order
rentalRouter.post(
  "/payments",
  requirePermission("rental:manage"),
  validateRequest({ body: payRentSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof payRentSchema>;
    const businessId = req.tenant!.businessId;

    const result = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const schedule = await RentScheduleModel.findOne(
        { _id: body.scheduleId, businessId },
        null,
        opts
      );
      if (!schedule) throw new NotFoundError("Rent schedule entry not found");
      if (schedule.status === "PAID") {
        throw new BadRequestError("Rent for this period is already paid in full");
      }

      if (body.lateFeePaise > 0) {
        schedule.lateFeePaise += body.lateFeePaise;
      }

      const totalDue = schedule.rentAmountPaise + schedule.lateFeePaise;
      const remaining = totalDue - schedule.paidPaise;
      if (body.amountPaise > remaining) {
        throw new BadRequestError(`Payment exceeds remaining due (INR ${(remaining / 100).toFixed(2)})`);
      }

      schedule.paidPaise += body.amountPaise;
      schedule.status = schedule.paidPaise >= totalDue ? "PAID" : "PARTIAL";
      await schedule.save(opts);

      const receiptNumber = `RNT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const [payment] = await RentPaymentModel.create(
        [
          {
            businessId,
            agreementId: schedule.agreementId,
            scheduleId: schedule._id,
            tenantId: schedule.tenantId,
            receiptNumber,
            amountPaise: body.amountPaise,
            paymentMode: body.paymentMode,
            notes: body.notes,
            receivedByUserId: req.authUser!.id
          }
        ],
        opts
      );

      const cashOrBank = body.paymentMode === "CASH" ? "1000" : "1010";
      await postBalancedJournalEntry({
        businessId,
        referenceType: "RENT_PAYMENT",
        referenceId: payment!._id.toString(),
        narration: `Rent payment ${receiptNumber} (${schedule.periodLabel})`,
        createdByUserId: req.authUser!.id,
        lines: [
          { accountCode: cashOrBank, debitPaise: body.amountPaise },
          { accountCode: "4100", creditPaise: body.amountPaise }
        ],
        session
      });

      return { schedule, payment };
    });

    return sendSuccess(res, 201, "Rent payment recorded", result);
  })
);

rentalRouter.post(
  "/payments/gateway-order",
  requirePermission("rental:manage"),
  asyncHandler(async (req: Request, res: Response) => {
    const schedule = await RentScheduleModel.findOne({
      _id: req.body?.scheduleId,
      businessId: req.tenant!.businessId
    });
    if (!schedule) throw new NotFoundError("Rent schedule not found");

    const duePaise = schedule.rentAmountPaise + schedule.lateFeePaise - schedule.paidPaise;
    if (duePaise <= 0) throw new BadRequestError("No outstanding rent due for this schedule");

    const order = await createGatewayOrderAdapter({
      businessId: req.tenant!.businessId,
      amountPaise: duePaise,
      referenceType: "RENTAL",
      referenceId: schedule._id.toString(),
      partyType: "TENANT",
      partyId: schedule.tenantId.toString(),
      idempotencyKey: req.header("idempotency-key") || undefined,
      actorUserId: req.authUser!.id
    });

    return sendSuccess(res, 201, "Online rent payment order created", order);
  })
);

// Maintenance & Rental Income Report
rentalRouter.get(
  "/maintenance",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const records = await MaintenanceRecordModel.find({
      businessId: req.tenant!.businessId
    })
      .populate("assetId", "name assetCode")
      .sort({ maintenanceDate: -1 });
    return sendSuccess(res, 200, "Maintenance records retrieved", { records });
  })
);

rentalRouter.post(
  "/maintenance",
  requirePermission("rental:manage"),
  validateRequest({ body: maintenanceSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const asset = await RentalAssetModel.findOne({
      _id: req.body.assetId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!asset) throw new NotFoundError("Rental asset not found");

    const record = await MaintenanceRecordModel.create({
      ...req.body,
      businessId: req.tenant!.businessId
    });
    return sendSuccess(res, 201, "Maintenance record logged", { record });
  })
);

rentalRouter.get(
  "/reports/summary",
  requirePermission("rental:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const businessId = req.tenant!.businessId;
    const [assets, schedules, payments, maintenance] = await Promise.all([
      RentalAssetModel.find({ businessId, isDeleted: false }),
      RentScheduleModel.find({ businessId }),
      RentPaymentModel.find({ businessId }),
      MaintenanceRecordModel.find({ businessId })
    ]);

    const totalCollectedPaise = payments.reduce((sum, p) => sum + p.amountPaise, 0);
    const totalPendingPaise = schedules
      .filter((s) => s.status !== "PAID")
      .reduce((sum, s) => sum + (s.rentAmountPaise + s.lateFeePaise - s.paidPaise), 0);
    const totalMaintenanceCostPaise = maintenance.reduce((sum, m) => sum + m.costPaise, 0);

    return sendSuccess(res, 200, "Rental summary report generated", {
      totalAssets: assets.length,
      rentedAssets: assets.filter((a) => a.availabilityStatus === "RENTED").length,
      availableAssets: assets.filter((a) => a.availabilityStatus === "AVAILABLE").length,
      totalCollectedPaise,
      totalPendingPaise,
      totalMaintenanceCostPaise,
      netRentalIncomePaise: totalCollectedPaise - totalMaintenanceCostPaise
    });
  })
);

export { rentalRouter };
