import mongoose, { Document, Schema, Types } from "mongoose";

export interface IBusinessMember extends Document {
  businessId: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  roleId: Types.ObjectId;
  branchIds: Types.ObjectId[];
  customPermissions: string[];
  deniedPermissions: string[];
  employeeCode: string;
  displayName: string;
  mobile: string;
  email: string;
  address?: string;
  designation: string;
  isSalesperson: boolean;
  status: "ACTIVE" | "SUSPENDED";
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const businessMemberSchema = new Schema<IBusinessMember>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    roleId: { type: Schema.Types.ObjectId, ref: "Role", required: true },
    branchIds: [{ type: Schema.Types.ObjectId, ref: "Branch" }],
    customPermissions: { type: [String], default: [] },
    deniedPermissions: { type: [String], default: [] },
    employeeCode: { type: String, required: true, trim: true, uppercase: true },
    displayName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    address: { type: String, trim: true },
    designation: { type: String, default: "Staff", trim: true },
    isSalesperson: { type: Boolean, default: false },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

businessMemberSchema.index({ businessId: 1, userId: 1 }, { unique: true });
businessMemberSchema.index({ businessId: 1, employeeCode: 1 }, { unique: true });
businessMemberSchema.index({ userId: 1, status: 1, isDeleted: 1 });

export const BusinessMemberModel = mongoose.model<IBusinessMember>(
  "BusinessMember",
  businessMemberSchema
);
