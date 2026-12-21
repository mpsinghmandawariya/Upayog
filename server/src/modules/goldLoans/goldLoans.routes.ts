import crypto from "crypto";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { decryptSensitive, encryptSensitive, maskSensitive } from "../../utils/crypto";
import { computeBpsAmount } from "../../utils/money";
import { runInTransaction } from "../../utils/transaction";
import { postBalancedJournalEntry } from "../accounting/accounting.service";
import { GoldLoanModel, LoanPaymentModel, PledgedItemModel } from "./goldLoan.model";

const createGoldLoanSchema = z.object({
  customerId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  customerKyc: z.object({
    fullName: z.string().trim().min(2).max(140),
    mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
    address: z.string().trim().min(3).max(300),
    idType: z.enum(["AADHAAR", "PAN", "VOTER_ID", "PASSPORT", "DRIVING_LICENSE"]),
    idNumber: z.string().trim().min(4).max(30),
    kycVerified: z.boolean().default(true)
  }),
  sanctionedPrincipalPaise: z.coerce.number().int().positive(),
  monthlyInterestBps: z.coerce.number().int().min(10).max(5000).default(150),
  tenureMonths: z.coerce.number().int().min(1).max(60).default(12),
  disbursementMode: z.enum(PAYMENT_MODES).default("CASH"),
  pledgedItems: z
    .array(
      z.object({
        itemDescription: z.string().trim().min(2).max(200),
        purity: z.string().trim().min(2).max(20).toUpperCase(),
        grossWeightMg: z.coerce.number().int().positive(),
        netWeightMg: z.coerce.number().int().positive(),
        itemCount: z.coerce.number().int().min(1).default(1),
        valuationPaise: z.coerce.number().int().positive(),
        photoUrls: z
          .array(
            z
              .string()
              .trim()
              .refine(
                (v) => v.startsWith("/uploads/") || /^https?:\/\/.+/i.test(v),
                "Invalid photo URL"
              )
          )
          .default([])
      })
    )
    .min(1)
});

const loanRepaymentSchema = z.object({
  paymentType: z.enum(["INTEREST", "PRINCIPAL", "PARTIAL", "FULL_SETTLEMENT", "PENALTY"]),
  amountPaise: z.coerce.number().int().positive(),
  interestComponentPaise: z.coerce.number().int().min(0).default(0),
  principalComponentPaise: z.coerce.number().int().min(0).default(0),
  paymentMode: z.enum(PAYMENT_MODES).default("CASH"),
  notes: z.string().trim().max(300).optional()
});

const loanIdParamsSchema = z.object({
  loanId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const goldLoansRouter = Router();
goldLoansRouter.use(requireAuth, requireTenant);

goldLoansRouter.get(
  "/",
  requirePermission("gold_loan:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const loans = await GoldLoanModel.find({ businessId: req.tenant!.businessId })
      .select("-customerKyc.idNumberEncrypted")
      .sort({ createdAt: -1 });

    const enriched = loans.map((loan) => ({
      ...loan.toObject(),
      monthlyInterestPaise: computeBpsAmount(loan.outstandingPrincipalPaise, loan.monthlyInterestBps)
    }));
    return sendSuccess(res, 200, "Gold loans retrieved", { loans: enriched });
  })
);

goldLoansRouter.get(
  "/:loanId",
  requirePermission("gold_loan:read"),
  validateRequest({ params: loanIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const loan = await GoldLoanModel.findOne({
      _id: req.params.loanId,
      businessId: req.tenant!.businessId
    });
    if (!loan) throw new NotFoundError("Gold loan not found");

    const [pledgedItems, payments] = await Promise.all([
      PledgedItemModel.find({ goldLoanId: loan._id }),
      LoanPaymentModel.find({ goldLoanId: loan._id }).sort({ paymentDate: -1 })
    ]);

    const obj = loan.toObject();
    const canViewFullKyc =
      req.tenant!.roleCode === "BUSINESS_OWNER" || req.tenant!.permissions.has("gold_loan:kyc");
    const decryptedId = canViewFullKyc
      ? decryptSensitive(obj.customerKyc.idNumberEncrypted)
      : undefined;

    const { idNumberEncrypted: _omit, ...safeKyc } = obj.customerKyc;

    return sendSuccess(res, 200, "Gold loan details retrieved", {
      loan: {
        ...obj,
        customerKyc: {
          ...safeKyc,
          ...(decryptedId ? { idNumber: decryptedId } : {})
        },
        monthlyInterestPaise: computeBpsAmount(loan.outstandingPrincipalPaise, loan.monthlyInterestBps)
      },
      pledgedItems,
      payments
    });
  })
);

goldLoansRouter.post(
  "/",
  requirePermission("gold_loan:manage"),
  validateRequest({ body: createGoldLoanSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createGoldLoanSchema>;
    const businessId = req.tenant!.businessId;

    const totalValuationPaise = body.pledgedItems.reduce((sum, i) => sum + i.valuationPaise, 0);
    if (body.sanctionedPrincipalPaise > totalValuationPaise) {
      throw new BadRequestError("Sanctioned loan principal cannot exceed pledged gold valuation");
    }

    const ltvBps = Math.round((body.sanctionedPrincipalPaise * 10000) / totalValuationPaise);
    const startDate = new Date();
    const dueDate = new Date(startDate);
    dueDate.setMonth(dueDate.getMonth() + 1);
    const maturityDate = new Date(startDate);
    maturityDate.setMonth(maturityDate.getMonth() + body.tenureMonths);

    const loanNumber = `GL-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const result = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const [loan] = await GoldLoanModel.create(
        [
          {
            businessId,
            loanNumber,
            customerId: body.customerId,
            customerKyc: {
              fullName: body.customerKyc.fullName,
              mobile: body.customerKyc.mobile,
              address: body.customerKyc.address,
              idType: body.customerKyc.idType,
              idNumberEncrypted: encryptSensitive(body.customerKyc.idNumber),
              idNumberMasked: maskSensitive(body.customerKyc.idNumber),
              kycVerified: body.customerKyc.kycVerified
            },
            sanctionedPrincipalPaise: body.sanctionedPrincipalPaise,
            outstandingPrincipalPaise: body.sanctionedPrincipalPaise,
            monthlyInterestBps: body.monthlyInterestBps,
            totalValuationPaise,
            ltvBps,
            startDate,
            dueDate,
            maturityDate,
            createdByUserId: req.authUser!.id
          }
        ],
        opts
      );

      const pledgedItems = await PledgedItemModel.create(
        body.pledgedItems.map((item) => ({
          businessId,
          goldLoanId: loan!._id,
          ...item,
          releaseStatus: "PLEDGED"
        })),
        opts
      );

      const cashOrBank = body.disbursementMode === "CASH" ? "1000" : "1010";
      await postBalancedJournalEntry({
        businessId,
        referenceType: "GOLD_LOAN_DISBURSEMENT",
        referenceId: loan!._id.toString(),
        narration: `Gold Loan ${loanNumber} disbursed to ${body.customerKyc.fullName}`,
        createdByUserId: req.authUser!.id,
        lines: [
          { accountCode: "1400", debitPaise: body.sanctionedPrincipalPaise },
          { accountCode: cashOrBank, creditPaise: body.sanctionedPrincipalPaise }
        ],
        session
      });

      return { loan, pledgedItems };
    });

    return sendSuccess(res, 201, "Gold loan created", result);
  })
);

goldLoansRouter.post(
  "/:loanId/repayments",
  requirePermission("gold_loan:manage"),
  validateRequest({ params: loanIdParamsSchema, body: loanRepaymentSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof loanRepaymentSchema>;
    const businessId = req.tenant!.businessId;

    const result = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const loan = await GoldLoanModel.findOne(
        { _id: req.params.loanId, businessId },
        null,
        opts
      );
      if (!loan) throw new NotFoundError("Gold loan not found");
      if (loan.status === "CLOSED") {
        throw new BadRequestError("Loan is already closed");
      }

      let interestPart = body.interestComponentPaise;
      let principalPart = body.principalComponentPaise;
      if (interestPart === 0 && principalPart === 0) {
        if (body.paymentType === "INTEREST" || body.paymentType === "PENALTY") {
          interestPart = body.amountPaise;
        } else if (body.paymentType === "FULL_SETTLEMENT") {
          principalPart = Math.min(loan.outstandingPrincipalPaise, body.amountPaise);
          interestPart = body.amountPaise - principalPart;
        } else {
          principalPart = Math.min(loan.outstandingPrincipalPaise, body.amountPaise);
          interestPart = body.amountPaise - principalPart;
        }
      }

      if (interestPart + principalPart !== body.amountPaise) {
        throw new BadRequestError("Interest + principal split must equal total repayment amount");
      }
      if (principalPart > loan.outstandingPrincipalPaise) {
        throw new BadRequestError("Principal repayment exceeds outstanding principal");
      }

      loan.outstandingPrincipalPaise -= principalPart;
      loan.totalInterestPaidPaise += interestPart;

      if (loan.outstandingPrincipalPaise === 0) {
        loan.status = "CLOSED";
        loan.closedAt = new Date();
      } else {
        const nextDue = new Date(loan.dueDate);
        nextDue.setMonth(nextDue.getMonth() + 1);
        loan.dueDate = nextDue;
      }
      await loan.save(opts);

      const receiptNumber = `GLR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const [payment] = await LoanPaymentModel.create(
        [
          {
            businessId,
            goldLoanId: loan._id,
            receiptNumber,
            paymentType: body.paymentType,
            amountPaise: body.amountPaise,
            interestComponentPaise: interestPart,
            principalComponentPaise: principalPart,
            paymentMode: body.paymentMode,
            notes: body.notes,
            receivedByUserId: req.authUser!.id
          }
        ],
        opts
      );

      const cashOrBank = body.paymentMode === "CASH" ? "1000" : "1010";
      const creditLines: Array<{ accountCode: string; creditPaise: number }> = [];
      if (principalPart > 0) creditLines.push({ accountCode: "1400", creditPaise: principalPart });
      if (interestPart > 0) creditLines.push({ accountCode: "4200", creditPaise: interestPart });

      await postBalancedJournalEntry({
        businessId,
        referenceType: "GOLD_LOAN_REPAYMENT",
        referenceId: payment!._id.toString(),
        narration: `Gold Loan ${loan.loanNumber} repayment (${receiptNumber})`,
        createdByUserId: req.authUser!.id,
        lines: [{ accountCode: cashOrBank, debitPaise: body.amountPaise }, ...creditLines],
        session
      });

      return { loan, payment };
    });

    return sendSuccess(res, 201, "Gold loan repayment recorded", result);
  })
);

goldLoansRouter.post(
  "/:loanId/release",
  requirePermission("gold_loan:manage"),
  validateRequest({ params: loanIdParamsSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const loan = await GoldLoanModel.findOne({
      _id: req.params.loanId,
      businessId: req.tenant!.businessId
    });
    if (!loan) throw new NotFoundError("Gold loan not found");
    if (loan.outstandingPrincipalPaise > 0) {
      throw new BadRequestError(
        "Pledged jewellery can only be released after full principal repayment"
      );
    }

    const now = new Date();
    loan.status = "CLOSED";
    loan.closedAt = loan.closedAt ?? now;
    loan.pledgedItemsReleasedAt = now;
    loan.releaseNotes = req.body?.notes ? String(req.body.notes) : "All pledged items released";
    await loan.save();

    await PledgedItemModel.updateMany(
      { goldLoanId: loan._id },
      { $set: { releaseStatus: "RELEASED", releasedAt: now } }
    );

    return sendSuccess(res, 200, "Pledged jewellery released and loan closed", { loan });
  })
);

export { goldLoansRouter };
