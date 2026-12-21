import mongoose, { Document, Schema, Types } from "mongoose";

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";

export interface IAccount extends Document {
  businessId: Types.ObjectId;
  code: string;
  name: string;
  accountType: AccountType;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const accountSchema = new Schema<IAccount>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    accountType: {
      type: String,
      enum: ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"],
      required: true
    },
    isSystem: { type: Boolean, default: true }
  },
  { timestamps: true }
);

accountSchema.index({ businessId: 1, code: 1 }, { unique: true });

export const AccountModel = mongoose.model<IAccount>("Account", accountSchema);
