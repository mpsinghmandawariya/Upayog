import mongoose, { Document, Schema, Types } from "mongoose";

export interface INotification extends Document {
  businessId?: Types.ObjectId;
  organizationId?: Types.ObjectId;
  userId?: Types.ObjectId;
  type:
    | "LOW_STOCK"
    | "NEW_SALE"
    | "PAYMENT_DUE"
    | "RENT_DUE"
    | "GOLD_LOAN_DUE"
    | "AGREEMENT_EXPIRY"
    | "SUBSCRIPTION_EXPIRY"
    | "EXPIRING_PRODUCT"
    | "SYSTEM";
  title: string;
  message: string;
  channel: "IN_APP" | "EMAIL" | "WHATSAPP" | "SMS";
  deliveryStatus: "DELIVERED_IN_APP" | "ADAPTER_UNCONFIGURED" | "DISPATCHED";
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    type: {
      type: String,
      enum: [
        "LOW_STOCK",
        "NEW_SALE",
        "PAYMENT_DUE",
        "RENT_DUE",
        "GOLD_LOAN_DUE",
        "AGREEMENT_EXPIRY",
        "SUBSCRIPTION_EXPIRY",
        "EXPIRING_PRODUCT",
        "SYSTEM"
      ],
      required: true
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    channel: { type: String, enum: ["IN_APP", "EMAIL", "WHATSAPP", "SMS"], default: "IN_APP" },
    deliveryStatus: {
      type: String,
      enum: ["DELIVERED_IN_APP", "ADAPTER_UNCONFIGURED", "DISPATCHED"],
      default: "DELIVERED_IN_APP"
    },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ businessId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>("Notification", notificationSchema);
