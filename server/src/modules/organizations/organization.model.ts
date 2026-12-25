import mongoose, { Document, Schema, Types } from "mongoose";

export type SubscriptionTierCode = "FREE" | "BASIC" | "PROFESSIONAL" | "ENTERPRISE";

export interface IOrganization extends Document {
  name: string;
  slug: string;
  ownerId: Types.ObjectId;
  billingEmail: string;
  planTier: SubscriptionTierCode;
  status: "ACTIVE" | "SUSPENDED";
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    billingEmail: { type: String, required: true, lowercase: true, trim: true },
    planTier: {
      type: String,
      enum: ["FREE", "BASIC", "PROFESSIONAL", "ENTERPRISE"],
      default: "FREE"
    },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

organizationSchema.index({ ownerId: 1, isDeleted: 1 });

export const OrganizationModel = mongoose.model<IOrganization>("Organization", organizationSchema);
