import mongoose, { Document, Schema, Types } from "mongoose";

export interface IJournalEntry extends Document {
  businessId: Types.ObjectId;
  entryNumber: string;
  entryDate: Date;
  referenceType: string;
  referenceId?: string;
  narration: string;
  totalDebitPaise: number;
  totalCreditPaise: number;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
}

const journalEntrySchema = new Schema<IJournalEntry>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    entryNumber: { type: String, required: true, trim: true },
    entryDate: { type: Date, required: true, default: Date.now },
    referenceType: { type: String, required: true, trim: true },
    referenceId: { type: String, trim: true },
    narration: { type: String, required: true, trim: true },
    totalDebitPaise: { type: Number, required: true, min: 0 },
    totalCreditPaise: { type: Number, required: true, min: 0 },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

journalEntrySchema.index({ businessId: 1, entryDate: -1 });
journalEntrySchema.index({ businessId: 1, entryNumber: 1 }, { unique: true });

export interface ILedgerEntry extends Document {
  businessId: Types.ObjectId;
  journalEntryId: Types.ObjectId;
  accountId: Types.ObjectId;
  accountCode: string;
  accountName: string;
  accountType: string;
  entryDate: Date;
  debitPaise: number;
  creditPaise: number;
  referenceType: string;
  referenceId?: string;
  narration: string;
  createdAt: Date;
}

const ledgerEntrySchema = new Schema<ILedgerEntry>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    journalEntryId: { type: Schema.Types.ObjectId, ref: "JournalEntry", required: true },
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    accountCode: { type: String, required: true },
    accountName: { type: String, required: true },
    accountType: { type: String, required: true },
    entryDate: { type: Date, required: true },
    debitPaise: { type: Number, required: true, min: 0, default: 0 },
    creditPaise: { type: Number, required: true, min: 0, default: 0 },
    referenceType: { type: String, required: true },
    referenceId: { type: String },
    narration: { type: String, required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ledgerEntrySchema.index({ businessId: 1, accountId: 1, entryDate: -1 });
ledgerEntrySchema.index({ businessId: 1, entryDate: -1 });

export const JournalEntryModel = mongoose.model<IJournalEntry>("JournalEntry", journalEntrySchema);
export const LedgerEntryModel = mongoose.model<ILedgerEntry>("LedgerEntry", ledgerEntrySchema);
