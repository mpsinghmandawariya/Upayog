import mongoose, { Document, Schema, Types } from "mongoose";

export interface ISupplier extends Document {
  businessId: Types.ObjectId;
  supplierCode: string;
  name: string;
  mobile: string;
  email?: string;
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  productsSupplied: string[];
  outstandingPaise: number;
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const supplierSchema = new Schema<ISupplier>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    supplierCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    gstin: { type: String, trim: true, uppercase: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    productsSupplied: { type: [String], default: [] },
    outstandingPaise: { type: Number, default: 0 },
    notes: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

supplierSchema.index({ businessId: 1, supplierCode: 1 }, { unique: true });
supplierSchema.index({ businessId: 1, mobile: 1 });
supplierSchema.index({ businessId: 1, isDeleted: 1, createdAt: -1 });
supplierSchema.index({ businessId: 1, isDeleted: 1, outstandingPaise: -1 });

export const SupplierModel = mongoose.model<ISupplier>("Supplier", supplierSchema);
