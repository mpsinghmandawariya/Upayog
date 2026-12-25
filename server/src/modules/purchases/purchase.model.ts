import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES } from "../../config/businessCatalog";

export interface IPurchaseLine {
  productId: Types.ObjectId;
  sku: string;
  variantSku: string;
  productName: string;
  hsnCode?: string;
  unit: string;
  quantityMilli: number;
  purchasePricePaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstRateBps: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  lineTotalPaise: number;
}

export interface IPurchase extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  supplierId: Types.ObjectId;
  supplierSnapshot: {
    name: string;
    mobile: string;
    gstin?: string;
    state?: string;
  };
  purchaseNumber: string;
  supplierInvoiceNumber?: string;
  items: IPurchaseLine[];
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  duePaise: number;
  isInterState: boolean;
  paymentMode: (typeof PAYMENT_MODES)[number];
  status: "RECORDED" | "PARTIAL" | "PAID" | "RETURNED";
  purchaseDate: Date;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseLineSchema = new Schema<IPurchaseLine>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true },
    variantSku: { type: String, default: "DEFAULT" },
    productName: { type: String, required: true },
    hsnCode: { type: String },
    unit: { type: String, required: true },
    quantityMilli: { type: Number, required: true, min: 1 },
    purchasePricePaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0 },
    taxablePaise: { type: Number, required: true },
    gstRateBps: { type: Number, required: true },
    cgstPaise: { type: Number, required: true },
    sgstPaise: { type: Number, required: true },
    igstPaise: { type: Number, required: true },
    lineTotalPaise: { type: Number, required: true }
  },
  { _id: false }
);

const purchaseSchema = new Schema<IPurchase>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierSnapshot: {
      name: { type: String, required: true },
      mobile: { type: String, required: true },
      gstin: { type: String },
      state: { type: String }
    },
    purchaseNumber: { type: String, required: true },
    supplierInvoiceNumber: { type: String },
    items: { type: [purchaseLineSchema], required: true },
    taxablePaise: { type: Number, required: true },
    cgstPaise: { type: Number, default: 0 },
    sgstPaise: { type: Number, default: 0 },
    igstPaise: { type: Number, default: 0 },
    totalTaxPaise: { type: Number, default: 0 },
    grandTotalPaise: { type: Number, required: true },
    paidPaise: { type: Number, default: 0 },
    duePaise: { type: Number, default: 0 },
    isInterState: { type: Boolean, default: false },
    paymentMode: { type: String, enum: PAYMENT_MODES, default: "BANK_TRANSFER" },
    status: {
      type: String,
      enum: ["RECORDED", "PARTIAL", "PAID", "RETURNED"],
      default: "RECORDED"
    },
    purchaseDate: { type: Date, default: Date.now },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

purchaseSchema.index({ businessId: 1, purchaseNumber: 1 }, { unique: true });
purchaseSchema.index({ businessId: 1, purchaseDate: -1 });
purchaseSchema.index({ businessId: 1, supplierId: 1, purchaseDate: -1 });
purchaseSchema.index({ businessId: 1, status: 1, purchaseDate: -1 });

export const PurchaseModel = mongoose.model<IPurchase>("Purchase", purchaseSchema);
