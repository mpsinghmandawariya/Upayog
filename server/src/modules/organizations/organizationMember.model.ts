import mongoose, { Document, Schema, Types } from "mongoose";

export type OrgRole = "ORG_OWNER" | "ORG_ADMIN" | "ORG_BILLING" | "ORG_MEMBER";

export interface IOrganizationMember extends Document {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  orgRole: OrgRole;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: Date;
  updatedAt: Date;
}

const organizationMemberSchema = new Schema<IOrganizationMember>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    orgRole: {
      type: String,
      enum: ["ORG_OWNER", "ORG_ADMIN", "ORG_BILLING", "ORG_MEMBER"],
      default: "ORG_MEMBER"
    },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" }
  },
  { timestamps: true }
);

organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
organizationMemberSchema.index({ userId: 1, status: 1 });

export const OrganizationMemberModel = mongoose.model<IOrganizationMember>(
  "OrganizationMember",
  organizationMemberSchema
);
