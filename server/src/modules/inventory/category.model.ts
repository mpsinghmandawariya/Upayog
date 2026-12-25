import mongoose, { Document, Schema, Types } from "mongoose";

export interface ICategory extends Document {
  businessId: Types.ObjectId;
  name: string;
  description?: string;
  parentCategoryId?: Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300 },
    parentCategoryId: { type: Schema.Types.ObjectId, ref: "Category" },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

categorySchema.index({ businessId: 1, name: 1 }, { unique: true });
categorySchema.index({ businessId: 1, isDeleted: 1, name: 1 });

export const CategoryModel = mongoose.model<ICategory>("Category", categorySchema);
