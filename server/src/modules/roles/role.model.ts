import mongoose, { Document, Schema, Types } from "mongoose";

export interface IRole extends Document {
  businessId: Types.ObjectId;
  name: string;
  code: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    description: { type: String, default: "", trim: true },
    isSystem: { type: Boolean, default: false },
    permissions: { type: [String], default: [] }
  },
  { timestamps: true }
);

roleSchema.index({ businessId: 1, code: 1 }, { unique: true });
roleSchema.index({ businessId: 1, isSystem: 1 });

export const RoleModel = mongoose.model<IRole>("Role", roleSchema);
