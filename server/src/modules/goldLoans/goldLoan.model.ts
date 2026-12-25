import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES } from "../../config/businessCatalog";

export interface IGoldLoan extends Document {
  businessId: Types.ObjectId;
  loanNumber: string;
  customerId?: Types.ObjectId;
  customerKyc: {
    fullName: string;
    mobile: string;
    address: string;
    idType: "AADHAAR" | "PAN" | "VOTER_ID" | "PASSPORT" | "DRIVING_LICENSE";
    idNumberEncrypted: string;
    idNumberMasked: string;
    kycVerified: boolean;
  };
  sanctionedPrincipalPaise: number;
  outstandingPrincipalPaise: number;
  monthlyInterestBps: number;
  totalValuationPaise: number;
  ltvBps: number;
  totalInterestPaidPaise: number;
  startDate: Date;
  dueDate: Date;
  maturityDate: Date;
  status: "ACTIVE" | "OVERDUE" | "CLOSED" | "DEFAULTED";
  closedAt?: Date;
  pledgedItemsReleasedAt?: Date;
  releaseNotes?: string;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const goldLoanSchema = new Schema<IGoldLoan>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    loanNumber: { type: String, required: true, trim: true, uppercase: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    customerKyc: {
      fullName: { type: String, required: true, trim: true },
      mobile: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
      idType: {
        type: String,
        enum: ["AADHAAR", "PAN", "VOTER_ID", "PASSPORT", "DRIVING_LICENSE"],
        required: true
      },
      idNumberEncrypted: { type: String, required: true },
      idNumberMasked: { type: String, required: true },
      kycVerified: { type: Boolean, default: true }
    },
    sanctionedPrincipalPaise: { type: Number, required: true, min: 1 },
    outstandingPrincipalPaise: { type: Number, required: true, min: 0 },
    monthlyInterestBps: { type: Number, required: true, min: 1 },
    totalValuationPaise: { type: Number, required: true, min: 1 },
    ltvBps: { type: Number, required: true, min: 1 },
    totalInterestPaidPaise: { type: Number, default: 0 },
    startDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    maturityDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["ACTIVE", "OVERDUE", "CLOSED", "DEFAULTED"],
      default: "ACTIVE"
    },
    closedAt: { type: Date },
    pledgedItemsReleasedAt: { type: Date },
    releaseNotes: { type: String },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

goldLoanSchema.index({ businessId: 1, loanNumber: 1 }, { unique: true });
goldLoanSchema.index({ businessId: 1, status: 1, dueDate: 1 });
goldLoanSchema.index({ businessId: 1, createdAt: -1 });

export interface IPledgedItem extends Document {
  businessId: Types.ObjectId;
  goldLoanId: Types.ObjectId;
  itemDescription: string;
  purity: string;
  grossWeightMg: number;
  netWeightMg: number;
  itemCount: number;
  valuationPaise: number;
  photoUrls: string[];
  releaseStatus: "PLEDGED" | "RELEASED";
  releasedAt?: Date;
}

const pledgedItemSchema = new Schema<IPledgedItem>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    goldLoanId: { type: Schema.Types.ObjectId, ref: "GoldLoan", required: true, index: true },
    itemDescription: { type: String, required: true, trim: true },
    purity: { type: String, required: true, trim: true, uppercase: true },
    grossWeightMg: { type: Number, required: true, min: 1 },
    netWeightMg: { type: Number, required: true, min: 1 },
    itemCount: { type: Number, default: 1, min: 1 },
    valuationPaise: { type: Number, required: true, min: 1 },
    photoUrls: { type: [String], default: [] },
    releaseStatus: { type: String, enum: ["PLEDGED", "RELEASED"], default: "PLEDGED" },
    releasedAt: { type: Date }
  },
  { timestamps: true }
);

export interface ILoanPayment extends Document {
  businessId: Types.ObjectId;
  goldLoanId: Types.ObjectId;
  receiptNumber: string;
  paymentType: "INTEREST" | "PRINCIPAL" | "PARTIAL" | "FULL_SETTLEMENT" | "PENALTY";
  amountPaise: number;
  interestComponentPaise: number;
  principalComponentPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  notes?: string;
  paymentDate: Date;
  receivedByUserId: Types.ObjectId;
}

const loanPaymentSchema = new Schema<ILoanPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    goldLoanId: { type: Schema.Types.ObjectId, ref: "GoldLoan", required: true, index: true },
    receiptNumber: { type: String, required: true },
    paymentType: {
      type: String,
      enum: ["INTEREST", "PRINCIPAL", "PARTIAL", "FULL_SETTLEMENT", "PENALTY"],
      required: true
    },
    amountPaise: { type: Number, required: true, min: 1 },
    interestComponentPaise: { type: Number, default: 0, min: 0 },
    principalComponentPaise: { type: Number, default: 0, min: 0 },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    notes: { type: String },
    paymentDate: { type: Date, default: Date.now },
    receivedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

loanPaymentSchema.index({ businessId: 1, goldLoanId: 1, paymentDate: -1 });

export const GoldLoanModel = mongoose.model<IGoldLoan>("GoldLoan", goldLoanSchema);
export const PledgedItemModel = mongoose.model<IPledgedItem>("PledgedItem", pledgedItemSchema);
export const LoanPaymentModel = mongoose.model<ILoanPayment>("LoanPayment", loanPaymentSchema);
