import mongoose, { Document, Schema, Types } from "mongoose";

export interface IStockBalance extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  productId: Types.ObjectId;
  variantSku: string;
  quantityMilli: number;
  reservedMilli: number;
  createdAt: Date;
  updatedAt: Date;
}

const stockBalanceSchema = new Schema<IStockBalance>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantSku: { type: String, default: "DEFAULT", trim: true, uppercase: true },
    quantityMilli: { type: Number, required: true, default: 0 },
    reservedMilli: { type: Number, required: true, default: 0 }
  },
  { timestamps: true }
);

stockBalanceSchema.index(
  { businessId: 1, branchId: 1, productId: 1, variantSku: 1 },
  { unique: true }
);
stockBalanceSchema.index({ businessId: 1, productId: 1 });

export const StockBalanceModel = mongoose.model<IStockBalance>("StockBalance", stockBalanceSchema);
