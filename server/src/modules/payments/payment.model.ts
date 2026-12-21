import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES } from "../../config/businessCatalog";

export type PaymentDirection = "INBOUND" | "OUTBOUND";
export type PaymentReferenceType =
  | "SALE"
  | "PURCHASE"
  | "RENTAL"
  | "GOLD_LOAN"
  | "CUSTOMER_RECEIPT"
  | "SUPPLIER_PAYMENT"
  | "REFUND";

export interface IPayment extends Document {
  businessId: Types.ObjectId;
  receiptNumber: string;
  direction: PaymentDirection;
  referenceType: PaymentReferenceType;
  referenceId?: string;
  partyType?: "CUSTOMER" | "SUPPLIER" | "TENANT";
  partyId?: Types.ObjectId;
  amountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  status: "PENDING" | "CAPTURED" | "FAILED" | "REFUNDED";
  idempotencyKey?: string;
  gatewayProvider?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  notes?: string;
  paymentDate: Date;
  receivedByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    receiptNumber: { type: String, required: true, trim: true },
    direction: { type: String, enum: ["INBOUND", "OUTBOUND"], required: true },
    referenceType: {
      type: String,
      enum: [
        "SALE",
        "PURCHASE",
        "RENTAL",
        "GOLD_LOAN",
        "CUSTOMER_RECEIPT",
        "SUPPLIER_PAYMENT",
        "REFUND"
      ],
      required: true
    },
    referenceId: { type: String, trim: true },
    partyType: { type: String, enum: ["CUSTOMER", "SUPPLIER", "TENANT"] },
    partyId: { type: Schema.Types.ObjectId },
    amountPaise: { type: Number, required: true, min: 1 },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    status: {
      type: String,
      enum: ["PENDING", "CAPTURED", "FAILED", "REFUNDED"],
      default: "CAPTURED"
    },
    idempotencyKey: { type: String, trim: true },
    gatewayProvider: { type: String, trim: true },
    gatewayOrderId: { type: String, trim: true },
    gatewayPaymentId: { type: String, trim: true },
    notes: { type: String, trim: true },
    paymentDate: { type: Date, default: Date.now },
    receivedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

paymentSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });
paymentSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } }
  }
);
paymentSchema.index({ businessId: 1, paymentDate: -1 });
paymentSchema.index({ businessId: 1, referenceType: 1, referenceId: 1 });

export interface IWebhookEvent extends Document {
  provider: string;
  eventId: string;
  eventType: string;
  signatureVerified: boolean;
  payload: Record<string, unknown>;
  processedAt: Date;
}

const webhookEventSchema = new Schema<IWebhookEvent>(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    signatureVerified: { type: Boolean, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    processedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

webhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const PaymentModel = mongoose.model<IPayment>("Payment", paymentSchema);
export const WebhookEventModel = mongoose.model<IWebhookEvent>("WebhookEvent", webhookEventSchema);
