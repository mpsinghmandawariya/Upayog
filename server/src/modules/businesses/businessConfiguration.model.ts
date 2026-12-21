import mongoose, { Document, Schema, Types } from "mongoose";
import { BUSINESS_CATEGORIES, BusinessCategoryCode } from "../../config/businessCatalog";

const categoryCodes = BUSINESS_CATEGORIES.map((c) => c.code);

export interface IBusinessConfiguration extends Document {
  businessId: Types.ObjectId;
  businessType: BusinessCategoryCode;
  enabledModules: string[];
  allowNegativeStock: boolean;
  gstEnabled: boolean;
  defaultTaxMode: "CGST_SGST" | "IGST";
  currency: "INR";
  industrySettings: Record<string, unknown>;
  reminderSettings: {
    lowStockAlerts: boolean;
    paymentDueAlerts: boolean;
    rentDueAlerts: boolean;
    goldLoanDueAlerts: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const businessConfigurationSchema = new Schema<IBusinessConfiguration>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    businessType: { type: String, enum: categoryCodes, required: true },
    enabledModules: { type: [String], default: [] },
    allowNegativeStock: { type: Boolean, default: false },
    gstEnabled: { type: Boolean, default: true },
    defaultTaxMode: { type: String, enum: ["CGST_SGST", "IGST"], default: "CGST_SGST" },
    currency: { type: String, enum: ["INR"], default: "INR" },
    industrySettings: { type: Schema.Types.Mixed, default: {} },
    reminderSettings: {
      lowStockAlerts: { type: Boolean, default: true },
      paymentDueAlerts: { type: Boolean, default: true },
      rentDueAlerts: { type: Boolean, default: true },
      goldLoanDueAlerts: { type: Boolean, default: true }
    }
  },
  { timestamps: true }
);

export const BusinessConfigurationModel = mongoose.model<IBusinessConfiguration>(
  "BusinessConfiguration",
  businessConfigurationSchema
);
