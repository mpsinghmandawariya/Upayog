import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES } from "../../config/businessCatalog";

export interface ISaleLineSnapshot {
  productId: Types.ObjectId;
  sku: string;
  variantSku: string;
  productName: string;
  hsnCode?: string;
  unit: string;
  quantityMilli: number;
  unitPricePaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstRateBps: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  lineTotalPaise: number;
}

export interface ISale extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceNumber: string;
  invoiceSeq: number;
  customerId?: Types.ObjectId;
  customerSnapshot: {
    name: string;
    mobile?: string;
    email?: string;
    gstin?: string;
    address?: string;
    state?: string;
  };
  businessSnapshot: {
    name: string;
    gstin?: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    mobile: string;
    email: string;
  };
  salespersonUserId: Types.ObjectId;
  items: ISaleLineSnapshot[];
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  duePaise: number;
  isGstInvoice: boolean;
  isInterState: boolean;
  paymentMode: (typeof PAYMENT_MODES)[number];
  status: "ISSUED" | "PARTIAL" | "PAID" | "CANCELLED" | "RETURNED";
  prescriptionVerified: boolean;
  prescriptionNotes?: string;
  notes?: string;
  invoiceDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const saleLineSnapshotSchema = new Schema<ISaleLineSnapshot>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true },
    variantSku: { type: String, default: "DEFAULT" },
    productName: { type: String, required: true },
    hsnCode: { type: String },
    unit: { type: String, required: true },
    quantityMilli: { type: Number, required: true, min: 1 },
    unitPricePaise: { type: Number, required: true, min: 0 },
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

const saleSchema = new Schema<ISale>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", required: true },
    invoiceNumber: { type: String, required: true, trim: true },
    invoiceSeq: { type: Number, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    customerSnapshot: {
      name: { type: String, required: true },
      mobile: { type: String },
      email: { type: String },
      gstin: { type: String },
      address: { type: String },
      state: { type: String }
    },
    businessSnapshot: {
      name: { type: String, required: true },
      gstin: { type: String },
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      mobile: { type: String, required: true },
      email: { type: String, required: true }
    },
    salespersonUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [saleLineSnapshotSchema], required: true },
    subtotalPaise: { type: Number, required: true },
    discountPaise: { type: Number, default: 0 },
    taxablePaise: { type: Number, required: true },
    cgstPaise: { type: Number, default: 0 },
    sgstPaise: { type: Number, default: 0 },
    igstPaise: { type: Number, default: 0 },
    totalTaxPaise: { type: Number, default: 0 },
    grandTotalPaise: { type: Number, required: true },
    paidPaise: { type: Number, default: 0 },
    duePaise: { type: Number, default: 0 },
    isGstInvoice: { type: Boolean, default: true },
    isInterState: { type: Boolean, default: false },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    status: {
      type: String,
      enum: ["ISSUED", "PARTIAL", "PAID", "CANCELLED", "RETURNED"],
      default: "ISSUED"
    },
    prescriptionVerified: { type: Boolean, default: false },
    prescriptionNotes: { type: String },
    notes: { type: String },
    invoiceDate: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

saleSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
saleSchema.index({ businessId: 1, invoiceDate: -1 });
saleSchema.index({ businessId: 1, status: 1, invoiceDate: -1 });
saleSchema.index({ businessId: 1, customerId: 1, invoiceDate: -1 });
saleSchema.index({ businessId: 1, salespersonUserId: 1, invoiceDate: -1 });

export interface ISaleItem extends Document {
  businessId: Types.ObjectId;
  saleId: Types.ObjectId;
  productId: Types.ObjectId;
  sku: string;
  productName: string;
  quantityMilli: number;
  unitPricePaise: number;
  taxablePaise: number;
  totalTaxPaise: number;
  lineTotalPaise: number;
  invoiceDate: Date;
}

const saleItemSchema = new Schema<ISaleItem>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    saleId: { type: Schema.Types.ObjectId, ref: "Sale", required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true },
    productName: { type: String, required: true },
    quantityMilli: { type: Number, required: true },
    unitPricePaise: { type: Number, required: true },
    taxablePaise: { type: Number, required: true },
    totalTaxPaise: { type: Number, required: true },
    lineTotalPaise: { type: Number, required: true },
    invoiceDate: { type: Date, required: true }
  },
  { timestamps: true }
);

saleItemSchema.index({ businessId: 1, productId: 1, invoiceDate: -1 });

export interface ISalesReturn extends Document {
  businessId: Types.ObjectId;
  saleId: Types.ObjectId;
  returnNumber: string;
  items: Array<{
    productId: Types.ObjectId;
    variantSku: string;
    quantityMilli: number;
    refundPaise: number;
  }>;
  totalRefundPaise: number;
  reason: string;
  processedByUserId: Types.ObjectId;
  createdAt: Date;
}

const salesReturnSchema = new Schema<ISalesReturn>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    saleId: { type: Schema.Types.ObjectId, ref: "Sale", required: true },
    returnNumber: { type: String, required: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        variantSku: { type: String, default: "DEFAULT" },
        quantityMilli: { type: Number, required: true },
        refundPaise: { type: Number, required: true }
      }
    ],
    totalRefundPaise: { type: Number, required: true },
    reason: { type: String, required: true },
    processedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

salesReturnSchema.index({ businessId: 1, saleId: 1, createdAt: -1 });

export const SaleModel = mongoose.model<ISale>("Sale", saleSchema);
export const SaleItemModel = mongoose.model<ISaleItem>("SaleItem", saleItemSchema);
export const SalesReturnModel = mongoose.model<ISalesReturn>("SalesReturn", salesReturnSchema);
