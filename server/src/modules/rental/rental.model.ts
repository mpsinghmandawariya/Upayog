import mongoose, { Document, Schema, Types } from "mongoose";
import { PAYMENT_MODES, RENTAL_ASSET_CATEGORIES } from "../../config/businessCatalog";

export interface IRentalAsset extends Document {
  businessId: Types.ObjectId;
  assetCode: string;
  name: string;
  category: (typeof RENTAL_ASSET_CATEGORIES)[number];
  description?: string;
  photoUrls: string[];
  addressOrLocation: string;
  ownerName: string;
  ownerMobile: string;
  registrationOrSerialNo?: string;
  defaultMonthlyRentPaise: number;
  defaultSecurityDepositPaise: number;
  availabilityStatus: "AVAILABLE" | "RENTED" | "MAINTENANCE";
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const rentalAssetSchema = new Schema<IRentalAsset>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    assetCode: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: RENTAL_ASSET_CATEGORIES, required: true },
    description: { type: String, trim: true },
    photoUrls: { type: [String], default: [] },
    addressOrLocation: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    ownerMobile: { type: String, required: true, trim: true },
    registrationOrSerialNo: { type: String, trim: true },
    defaultMonthlyRentPaise: { type: Number, required: true, min: 0 },
    defaultSecurityDepositPaise: { type: Number, default: 0, min: 0 },
    availabilityStatus: {
      type: String,
      enum: ["AVAILABLE", "RENTED", "MAINTENANCE"],
      default: "AVAILABLE"
    },
    isDeleted: { type: Boolean, default: false }
  },
  { timestamps: true }
);

rentalAssetSchema.index({ businessId: 1, assetCode: 1 }, { unique: true });
rentalAssetSchema.index({ businessId: 1, isDeleted: 1, availabilityStatus: 1 });

export interface ITenant extends Document {
  businessId: Types.ObjectId;
  tenantCode: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  idType?: string;
  idNumberEncrypted?: string;
  idNumberMasked?: string;
  kycVerified: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tenantSchema = new Schema<ITenant>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    tenantCode: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    idType: { type: String, trim: true },
    idNumberEncrypted: { type: String },
    idNumberMasked: { type: String },
    kycVerified: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false }
  },
  { timestamps: true }
);

tenantSchema.index({ businessId: 1, tenantCode: 1 }, { unique: true });
tenantSchema.index({ businessId: 1, isDeleted: 1, mobile: 1 });

export interface IRentalAgreement extends Document {
  businessId: Types.ObjectId;
  agreementNumber: string;
  assetId: Types.ObjectId;
  tenantId: Types.ObjectId;
  rentAmountPaise: number;
  securityDepositPaise: number;
  depositPaidPaise: number;
  startDate: Date;
  endDate: Date;
  paymentFrequency: "MONTHLY" | "CUSTOM_DAYS";
  customCycleDays?: number;
  dueDayOfMonth: number;
  lateFeeBps: number;
  graceDays: number;
  documentUrls: string[];
  status: "ACTIVE" | "EXPIRED" | "TERMINATED" | "RENEWED";
  renewedFromAgreementId?: Types.ObjectId;
  terminationReason?: string;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const rentalAgreementSchema = new Schema<IRentalAgreement>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    agreementNumber: { type: String, required: true, uppercase: true, trim: true },
    assetId: { type: Schema.Types.ObjectId, ref: "RentalAsset", required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    rentAmountPaise: { type: Number, required: true, min: 1 },
    securityDepositPaise: { type: Number, default: 0, min: 0 },
    depositPaidPaise: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    paymentFrequency: { type: String, enum: ["MONTHLY", "CUSTOM_DAYS"], default: "MONTHLY" },
    customCycleDays: { type: Number, min: 1 },
    dueDayOfMonth: { type: Number, min: 1, max: 28, default: 5 },
    lateFeeBps: { type: Number, min: 0, default: 200 },
    graceDays: { type: Number, min: 0, default: 5 },
    documentUrls: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["ACTIVE", "EXPIRED", "TERMINATED", "RENEWED"],
      default: "ACTIVE"
    },
    renewedFromAgreementId: { type: Schema.Types.ObjectId, ref: "RentalAgreement" },
    terminationReason: { type: String },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

rentalAgreementSchema.index({ businessId: 1, agreementNumber: 1 }, { unique: true });
rentalAgreementSchema.index({ businessId: 1, status: 1, endDate: 1 });

export interface IRentSchedule extends Document {
  businessId: Types.ObjectId;
  agreementId: Types.ObjectId;
  assetId: Types.ObjectId;
  tenantId: Types.ObjectId;
  periodLabel: string;
  dueDate: Date;
  rentAmountPaise: number;
  lateFeePaise: number;
  paidPaise: number;
  status: "PENDING" | "PARTIAL" | "PAID" | "OVERDUE";
}

const rentScheduleSchema = new Schema<IRentSchedule>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    agreementId: { type: Schema.Types.ObjectId, ref: "RentalAgreement", required: true, index: true },
    assetId: { type: Schema.Types.ObjectId, ref: "RentalAsset", required: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
    periodLabel: { type: String, required: true },
    dueDate: { type: Date, required: true },
    rentAmountPaise: { type: Number, required: true, min: 1 },
    lateFeePaise: { type: Number, default: 0, min: 0 },
    paidPaise: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["PENDING", "PARTIAL", "PAID", "OVERDUE"],
      default: "PENDING"
    }
  },
  { timestamps: true }
);

rentScheduleSchema.index({ businessId: 1, status: 1, dueDate: 1 });

export interface IRentPayment extends Document {
  businessId: Types.ObjectId;
  agreementId: Types.ObjectId;
  scheduleId: Types.ObjectId;
  tenantId: Types.ObjectId;
  receiptNumber: string;
  amountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  status: "PENDING" | "CAPTURED";
  gatewayOrderId?: string;
  notes?: string;
  paymentDate: Date;
  receivedByUserId: Types.ObjectId;
}

const rentPaymentSchema = new Schema<IRentPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    agreementId: { type: Schema.Types.ObjectId, ref: "RentalAgreement", required: true },
    scheduleId: { type: Schema.Types.ObjectId, ref: "RentSchedule", required: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
    receiptNumber: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    paymentMode: { type: String, enum: PAYMENT_MODES, required: true },
    status: { type: String, enum: ["PENDING", "CAPTURED"], default: "CAPTURED" },
    gatewayOrderId: { type: String },
    notes: { type: String },
    paymentDate: { type: Date, default: Date.now },
    receivedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

rentPaymentSchema.index({ businessId: 1, agreementId: 1, paymentDate: -1 });
rentPaymentSchema.index({ businessId: 1, paymentDate: -1 });

export interface IMaintenanceRecord extends Document {
  businessId: Types.ObjectId;
  assetId: Types.ObjectId;
  title: string;
  description?: string;
  costPaise: number;
  maintenanceDate: Date;
  status: "OPEN" | "COMPLETED";
}

const maintenanceSchema = new Schema<IMaintenanceRecord>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    assetId: { type: Schema.Types.ObjectId, ref: "RentalAsset", required: true },
    title: { type: String, required: true },
    description: { type: String },
    costPaise: { type: Number, default: 0, min: 0 },
    maintenanceDate: { type: Date, default: Date.now },
    status: { type: String, enum: ["OPEN", "COMPLETED"], default: "OPEN" }
  },
  { timestamps: true }
);

maintenanceSchema.index({ businessId: 1, assetId: 1, status: 1 });

export const RentalAssetModel = mongoose.model<IRentalAsset>("RentalAsset", rentalAssetSchema);
export const TenantModel = mongoose.model<ITenant>("Tenant", tenantSchema);
export const RentalAgreementModel = mongoose.model<IRentalAgreement>(
  "RentalAgreement",
  rentalAgreementSchema
);
export const RentScheduleModel = mongoose.model<IRentSchedule>("RentSchedule", rentScheduleSchema);
export const RentPaymentModel = mongoose.model<IRentPayment>("RentPayment", rentPaymentSchema);
export const MaintenanceRecordModel = mongoose.model<IMaintenanceRecord>(
  "MaintenanceRecord",
  maintenanceSchema
);
