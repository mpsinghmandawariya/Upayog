import mongoose, { Document, Schema, Types } from "mongoose";

export type StockMovementType =
  | "OPENING"
  | "PURCHASE"
  | "SALE"
  | "SALES_RETURN"
  | "PURCHASE_RETURN"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "TRANSFER_IN"
  | "TRANSFER_OUT";

export interface IStockMovement extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  productId: Types.ObjectId;
  variantSku: string;
  movementType: StockMovementType;
  quantityDeltaMilli: number;
  balanceAfterMilli: number;
  unitCostPaise: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
}

const stockMovementSchema = new Schema<IStockMovement>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantSku: { type: String, default: "DEFAULT", trim: true, uppercase: true },
    movementType: {
      type: String,
      enum: [
        "OPENING",
        "PURCHASE",
        "SALE",
        "SALES_RETURN",
        "PURCHASE_RETURN",
        "ADJUSTMENT_IN",
        "ADJUSTMENT_OUT",
        "TRANSFER_IN",
        "TRANSFER_OUT"
      ],
      required: true
    },
    quantityDeltaMilli: { type: Number, required: true },
    balanceAfterMilli: { type: Number, required: true },
    unitCostPaise: { type: Number, default: 0 },
    referenceType: { type: String, trim: true },
    referenceId: { type: String, trim: true },
    notes: { type: String, trim: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ businessId: 1, productId: 1, createdAt: -1 });
stockMovementSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });

export const StockMovementModel = mongoose.model<IStockMovement>(
  "StockMovement",
  stockMovementSchema
);
