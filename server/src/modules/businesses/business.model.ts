import mongoose, { Document, Schema, Types } from "mongoose";
import { BUSINESS_CATEGORIES, BusinessCategoryCode } from "../../config/businessCatalog";

const categoryCodes = BUSINESS_CATEGORIES.map((c) => c.code);

export interface IBusiness extends Document {
  organizationId: Types.ObjectId;
  businessType: BusinessCategoryCode;
  name: string;
  code: string;
  gstin?: string;
  pan?: string;
  email: string;
  mobile: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  logoUrl?: string;
  upiId?: string;
  upiPayeeName?: string;
  financialYearStartMonth: number;
  invoicePrefix: string;
  invoiceNextSeq: number;
  status: "ACTIVE" | "ARCHIVED";
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const businessSchema = new Schema<IBusiness>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true
    },
    businessType: { type: String, enum: categoryCodes, required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    gstin: { type: String, trim: true, uppercase: true },
    pan: { type: String, trim: true, uppercase: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    logoUrl: { type: String, trim: true },
    upiId: { type: String, trim: true, lowercase: true, maxlength: 120 },
    upiPayeeName: { type: String, trim: true, maxlength: 120 },
    financialYearStartMonth: { type: Number, min: 1, max: 12, default: 4 },
    invoicePrefix: { type: String, default: "INV", uppercase: true, trim: true, maxlength: 16 },
    invoiceNextSeq: { type: Number, min: 1, default: 1 },
    status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE" },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

businessSchema.index({ organizationId: 1, code: 1 }, { unique: true });
businessSchema.index({ organizationId: 1, isDeleted: 1, status: 1 });

export const BusinessModel = mongoose.model<IBusiness>("Business", businessSchema);
