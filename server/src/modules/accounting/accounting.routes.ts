import { Request, Response, Router } from "express";
import { z } from "zod";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { runInTransaction } from "../../utils/transaction";
import { AccountModel } from "./account.model";
import { ExpenseModel } from "./expenseAndTax.model";
import { JournalEntryModel, LedgerEntryModel } from "./journalEntry.model";
import {
  ensureBusinessAccounts,
  getAccountingStatements,
  postBalancedJournalEntry
} from "./accounting.service";

const createJournalSchema = z.object({
  narration: z.string().trim().min(3).max(300),
  entryDate: z.string().datetime().optional(),
  lines: z
    .array(
      z.object({
        accountCode: z.string().trim().min(2),
        debitPaise: z.coerce.number().int().min(0).default(0),
        creditPaise: z.coerce.number().int().min(0).default(0)
      })
    )
    .min(2)
});

const createExpenseSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  category: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(160),
  amountPaise: z.coerce.number().int().positive(),
  paymentMode: z.enum(PAYMENT_MODES).default("CASH"),
  expenseDate: z.string().datetime().optional(),
  notes: z.string().trim().max(300).optional()
});

const accountingRouter = Router();
accountingRouter.use(requireAuth, requireTenant);

accountingRouter.get(
  "/accounts",
  requirePermission("accounting:read"),
  asyncHandler(async (req: Request, res: Response) => {
    await ensureBusinessAccounts(req.tenant!.businessId);
    const accounts = await AccountModel.find({ businessId: req.tenant!.businessId }).sort({
      code: 1
    });
    return sendSuccess(res, 200, "Chart of accounts retrieved", { accounts });
  })
);

accountingRouter.get(
  "/statements",
  requirePermission("accounting:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const statements = await getAccountingStatements(req.tenant!.businessId, { from, to });
    return sendSuccess(res, 200, "Financial statements generated from ledger", statements);
  })
);

accountingRouter.get(
  "/journals",
  requirePermission("accounting:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const filter = { businessId: req.tenant!.businessId };

    const [total, journals] = await Promise.all([
      JournalEntryModel.countDocuments(filter),
      JournalEntryModel.find(filter)
        .sort({ entryDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Journal entries retrieved",
      { journals },
      buildPaginationMeta(page, limit, total)
    );
  })
);

accountingRouter.get(
  "/ledger",
  requirePermission("accounting:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 30);
    const filter: Record<string, unknown> = { businessId: req.tenant!.businessId };
    if (req.query.accountCode) filter.accountCode = String(req.query.accountCode);

    const [total, entries] = await Promise.all([
      LedgerEntryModel.countDocuments(filter),
      LedgerEntryModel.find(filter)
        .sort({ entryDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "General ledger entries retrieved",
      { entries },
      buildPaginationMeta(page, limit, total)
    );
  })
);

accountingRouter.post(
  "/journals",
  requirePermission("accounting:write"),
  validateRequest({ body: createJournalSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const journal = await runInTransaction((session) =>
      postBalancedJournalEntry({
        businessId: req.tenant!.businessId,
        entryDate: req.body.entryDate ? new Date(req.body.entryDate) : new Date(),
        referenceType: "MANUAL_JOURNAL",
        narration: req.body.narration,
        createdByUserId: req.authUser!.id,
        lines: req.body.lines,
        session
      })
    );
    return sendSuccess(res, 201, "Journal entry posted", { journal });
  })
);

accountingRouter.get(
  "/expenses",
  requirePermission("accounting:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const expenses = await ExpenseModel.find({ businessId: req.tenant!.businessId }).sort({
      expenseDate: -1
    });
    return sendSuccess(res, 200, "Expenses retrieved", { expenses });
  })
);

accountingRouter.post(
  "/expenses",
  requirePermission("accounting:write"),
  validateRequest({ body: createExpenseSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const paymentAccountCode = req.body.paymentMode === "CASH" ? "1000" : "1010";
    const expense = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const [created] = await ExpenseModel.create(
        [
          {
            ...req.body,
            businessId: req.tenant!.businessId,
            expenseDate: req.body.expenseDate ? new Date(req.body.expenseDate) : new Date(),
            createdByUserId: req.authUser!.id
          }
        ],
        opts
      );

      await postBalancedJournalEntry({
        businessId: req.tenant!.businessId,
        entryDate: created!.expenseDate,
        referenceType: "EXPENSE",
        referenceId: created!._id.toString(),
        narration: `Expense: ${req.body.title}`,
        createdByUserId: req.authUser!.id,
        lines: [
          { accountCode: "5100", debitPaise: req.body.amountPaise },
          { accountCode: paymentAccountCode, creditPaise: req.body.amountPaise }
        ],
        session
      });

      return created;
    });

    return sendSuccess(res, 201, "Expense recorded", { expense });
  })
);

export { accountingRouter };
