import mongoose, { Document, Schema, Types } from "mongoose";

export interface IBranch extends Document {
  businessId: Types.ObjectId;
  name: string;
  code: string;
  isPrimary: boolean;
  mobile: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const branchSchema = new Schema<IBranch>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    isPrimary: { type: Boolean, default: false },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

branchSchema.index({ businessId: 1, code: 1 }, { unique: true });
branchSchema.index({ businessId: 1, isDeleted: 1, isPrimary: -1 });

export const BranchModel = mongoose.model<IBranch>("Branch", branchSchema);
