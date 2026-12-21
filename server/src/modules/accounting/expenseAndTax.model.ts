import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES } from "../../config/businessCatalog";

export interface IExpense extends Document {
  businessId: Types.ObjectId;
  branchId?: Types.ObjectId;
  category: string;
  title: string;
  amountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  expenseDate: Date;
  notes?: string;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch" },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    amountPaise: { type: Number, required: true, min: 1 },
    paymentMode: { type: String, enum: PAYMENT_MODES, default: "CASH" },
    expenseDate: { type: Date, default: Date.now },
    notes: { type: String, trim: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

expenseSchema.index({ businessId: 1, expenseDate: -1 });

export interface ITaxRecord extends Document {
  businessId: Types.ObjectId;
  sourceType: "SALE" | "PURCHASE" | "CREDIT_NOTE" | "DEBIT_NOTE";
  sourceId: string;
  documentNumber: string;
  partyGstin?: string;
  taxDirection: "OUTPUT" | "INPUT";
  hsnCode?: string;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  documentDate: Date;
  createdAt: Date;
}

const taxRecordSchema = new Schema<ITaxRecord>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    sourceType: {
      type: String,
      enum: ["SALE", "PURCHASE", "CREDIT_NOTE", "DEBIT_NOTE"],
      required: true
    },
    sourceId: { type: String, required: true },
    documentNumber: { type: String, required: true },
    partyGstin: { type: String, uppercase: true, trim: true },
    taxDirection: { type: String, enum: ["OUTPUT", "INPUT"], required: true },
    hsnCode: { type: String, trim: true },
    taxablePaise: { type: Number, required: true },
    cgstPaise: { type: Number, required: true },
    sgstPaise: { type: Number, required: true },
    igstPaise: { type: Number, required: true },
    totalTaxPaise: { type: Number, required: true },
    documentDate: { type: Date, required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

taxRecordSchema.index({ businessId: 1, taxDirection: 1, documentDate: -1 });

export const ExpenseModel = mongoose.model<IExpense>("Expense", expenseSchema);
export const TaxRecordModel = mongoose.model<ITaxRecord>("TaxRecord", taxRecordSchema);
