import crypto from "crypto";
import { ClientSession, Types } from "mongoose";
import { BadRequestError } from "../../utils/appError";
import { AccountModel, AccountType, IAccount } from "./account.model";
import { JournalEntryModel, LedgerEntryModel } from "./journalEntry.model";

export const DEFAULT_ACCOUNTS: Array<{ code: string; name: string; accountType: AccountType }> = [
  { code: "1000", name: "Cash in Hand", accountType: "ASSET" },
  { code: "1010", name: "Bank & UPI Accounts", accountType: "ASSET" },
  { code: "1100", name: "Accounts Receivable", accountType: "ASSET" },
  { code: "1200", name: "Inventory Asset", accountType: "ASSET" },
  { code: "1300", name: "Input GST Credit", accountType: "ASSET" },
  { code: "1400", name: "Gold Loan Principal Receivable", accountType: "ASSET" },
  { code: "2000", name: "Accounts Payable", accountType: "LIABILITY" },
  { code: "2100", name: "Output CGST Payable", accountType: "LIABILITY" },
  { code: "2110", name: "Output SGST Payable", accountType: "LIABILITY" },
  { code: "2120", name: "Output IGST Payable", accountType: "LIABILITY" },
  { code: "2200", name: "Tenant Security Deposits Held", accountType: "LIABILITY" },
  { code: "3000", name: "Owner Capital & Equity", accountType: "EQUITY" },
  { code: "4000", name: "Sales Revenue", accountType: "REVENUE" },
  { code: "4100", name: "Rental Income", accountType: "REVENUE" },
  { code: "4200", name: "Gold Loan Interest Income", accountType: "REVENUE" },
  { code: "5000", name: "Purchases & Direct Cost", accountType: "EXPENSE" },
  { code: "5100", name: "Operating Expenses", accountType: "EXPENSE" }
];

export async function ensureBusinessAccounts(
  businessId: string,
  session?: ClientSession | null
): Promise<Map<string, IAccount>> {
  const opts = session ? { session } : undefined;
  let existing = await AccountModel.find({ businessId }, null, opts);

  if (existing.length === 0) {
    existing = await AccountModel.create(
      DEFAULT_ACCOUNTS.map((acc) => ({
        businessId,
        code: acc.code,
        name: acc.name,
        accountType: acc.accountType,
        isSystem: true
      })),
      opts
    );
  }

  const map = new Map<string, IAccount>();
  for (const acc of existing) {
    map.set(acc.code, acc);
  }
  return map;
}

export interface JournalLineInput {
  accountCode: string;
  debitPaise?: number;
  creditPaise?: number;
}

export async function postBalancedJournalEntry(input: {
  businessId: string;
  entryDate?: Date;
  referenceType: string;
  referenceId?: string;
  narration: string;
  createdByUserId: string;
  lines: JournalLineInput[];
  session?: ClientSession | null;
}) {
  const nonZeroLines = input.lines.filter(
    (l) => (l.debitPaise ?? 0) > 0 || (l.creditPaise ?? 0) > 0
  );
  if (nonZeroLines.length < 2) {
    throw new BadRequestError("Journal entry requires at least two balanced non-zero lines");
  }

  let totalDebitPaise = 0;
  let totalCreditPaise = 0;
  for (const line of nonZeroLines) {
    const debit = line.debitPaise ?? 0;
    const credit = line.creditPaise ?? 0;
    if (debit < 0 || credit < 0 || (debit > 0 && credit > 0)) {
      throw new BadRequestError("Each journal line must have either positive debit or positive credit");
    }
    totalDebitPaise += debit;
    totalCreditPaise += credit;
  }

  if (totalDebitPaise !== totalCreditPaise || totalDebitPaise <= 0) {
    throw new BadRequestError(
      `Unbalanced journal entry: debit (${totalDebitPaise}) != credit (${totalCreditPaise})`
    );
  }

  const accountMap = await ensureBusinessAccounts(input.businessId, input.session);
  const entryDate = input.entryDate ?? new Date();
  const entryNumber = `JE-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const opts = input.session ? { session: input.session } : undefined;
  const [journal] = await JournalEntryModel.create(
    [
      {
        businessId: input.businessId,
        entryNumber,
        entryDate,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        narration: input.narration,
        totalDebitPaise,
        totalCreditPaise,
        createdByUserId: input.createdByUserId
      }
    ],
    opts
  );

  if (!journal) {
    throw new Error("Failed to create journal entry");
  }

  const ledgerDocs = nonZeroLines.map((line) => {
    const account = accountMap.get(line.accountCode);
    if (!account) {
      throw new BadRequestError(`Account code '${line.accountCode}' not found in chart of accounts`);
    }
    return {
      businessId: input.businessId,
      journalEntryId: journal._id,
      accountId: account._id,
      accountCode: account.code,
      accountName: account.name,
      accountType: account.accountType,
      entryDate,
      debitPaise: line.debitPaise ?? 0,
      creditPaise: line.creditPaise ?? 0,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      narration: input.narration
    };
  });

  await LedgerEntryModel.create(ledgerDocs, opts);
  return journal;
}

export async function getAccountingStatements(
  businessId: string,
  range?: { from?: Date; to?: Date }
) {
  await ensureBusinessAccounts(businessId);

  const match: Record<string, unknown> = { businessId: new Types.ObjectId(businessId) };
  if (range?.from || range?.to) {
    const dateFilter: Record<string, Date> = {};
    if (range.from) dateFilter.$gte = range.from;
    if (range.to) dateFilter.$lte = range.to;
    match.entryDate = dateFilter;
  }

  const aggregated = await LedgerEntryModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          accountCode: "$accountCode",
          accountName: "$accountName",
          accountType: "$accountType"
        },
        totalDebitPaise: { $sum: "$debitPaise" },
        totalCreditPaise: { $sum: "$creditPaise" }
      }
    },
    { $sort: { "_id.accountCode": 1 } }
  ]);

  let grandDebitPaise = 0;
  let grandCreditPaise = 0;
  let totalRevenuePaise = 0;
  let totalExpensePaise = 0;
  let totalAssetPaise = 0;
  let totalLiabilityPaise = 0;
  let totalEquityPaise = 0;

  const trialBalance = aggregated.map((row) => {
    const debit = Number(row.totalDebitPaise);
    const credit = Number(row.totalCreditPaise);
    const accountType = String(row._id.accountType);

    grandDebitPaise += debit;
    grandCreditPaise += credit;

    if (accountType === "REVENUE") totalRevenuePaise += credit - debit;
    if (accountType === "EXPENSE") totalExpensePaise += debit - credit;
    if (accountType === "ASSET") totalAssetPaise += debit - credit;
    if (accountType === "LIABILITY") totalLiabilityPaise += credit - debit;
    if (accountType === "EQUITY") totalEquityPaise += credit - debit;

    return {
      accountCode: String(row._id.accountCode),
      accountName: String(row._id.accountName),
      accountType,
      totalDebitPaise: debit,
      totalCreditPaise: credit,
      netBalancePaise:
        accountType === "ASSET" || accountType === "EXPENSE" ? debit - credit : credit - debit
    };
  });

  const netProfitPaise = totalRevenuePaise - totalExpensePaise;

  return {
    trialBalance,
    isBalanced: grandDebitPaise === grandCreditPaise,
    totals: {
      grandDebitPaise,
      grandCreditPaise
    },
    profitAndLoss: {
      totalRevenuePaise,
      totalExpensePaise,
      netProfitPaise
    },
    balanceSheet: {
      totalAssetPaise,
      totalLiabilityPaise,
      totalEquityWithCurrentEarningsPaise: totalEquityPaise + netProfitPaise
    }
  };
}
