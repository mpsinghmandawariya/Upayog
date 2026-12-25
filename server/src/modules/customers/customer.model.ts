import mongoose, { Document, Schema, Types } from "mongoose";

export interface ICustomer extends Document {
  businessId: Types.ObjectId;
  customerCode: string;
  name: string;
  mobile: string;
  email?: string;
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  customerCategory: "RETAIL" | "WHOLESALE" | "VIP" | "GOLD_LOAN" | "RENTAL";
  creditLimitPaise: number;
  outstandingPaise: number;
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    customerCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    gstin: { type: String, trim: true, uppercase: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    customerCategory: {
      type: String,
      enum: ["RETAIL", "WHOLESALE", "VIP", "GOLD_LOAN", "RENTAL"],
      default: "RETAIL"
    },
    creditLimitPaise: { type: Number, min: 0, default: 0 },
    outstandingPaise: { type: Number, default: 0 },
    notes: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

customerSchema.index({ businessId: 1, customerCode: 1 }, { unique: true });
customerSchema.index({ businessId: 1, mobile: 1 });
customerSchema.index({ businessId: 1, isDeleted: 1, createdAt: -1 });
customerSchema.index({ businessId: 1, isDeleted: 1, outstandingPaise: -1 });

export const CustomerModel = mongoose.model<ICustomer>("Customer", customerSchema);
