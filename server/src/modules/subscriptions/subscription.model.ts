import mongoose, { Document, Schema, Types } from "mongoose";

export type PlanCode = "FREE" | "BASIC" | "PROFESSIONAL" | "ENTERPRISE";

export interface ISubscriptionPlan extends Document {
  code: PlanCode;
  name: string;
  description: string;
  monthlyPricePaise: number;
  yearlyPricePaise: number;
  maxBusinesses: number;
  maxEmployeesPerBusiness: number;
  maxStorageMb: number;
  features: string[];
  isActive: boolean;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    code: {
      type: String,
      enum: ["FREE", "BASIC", "PROFESSIONAL", "ENTERPRISE"],
      required: true,
      unique: true
    },
    name: { type: String, required: true },
    description: { type: String, required: true },
    monthlyPricePaise: { type: Number, required: true, min: 0 },
    yearlyPricePaise: { type: Number, required: true, min: 0 },
    maxBusinesses: { type: Number, required: true, min: 1 },
    maxEmployeesPerBusiness: { type: Number, required: true, min: 1 },
    maxStorageMb: { type: Number, required: true, min: 50 },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export interface ISubscription extends Document {
  organizationId: Types.ObjectId;
  planCode: PlanCode;
  billingCycle: "MONTHLY" | "YEARLY";
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  paymentHistory: Array<{
    amountPaise: number;
    billingCycle: "MONTHLY" | "YEARLY";
    planCode: PlanCode;
    paidAt: Date;
    referenceId: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true
    },
    planCode: {
      type: String,
      enum: ["FREE", "BASIC", "PROFESSIONAL", "ENTERPRISE"],
      default: "FREE"
    },
    billingCycle: { type: String, enum: ["MONTHLY", "YEARLY"], default: "MONTHLY" },
    status: { type: String, enum: ["ACTIVE", "EXPIRED", "CANCELLED"], default: "ACTIVE" },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    },
    paymentHistory: [
      {
        amountPaise: { type: Number, required: true },
        billingCycle: { type: String, enum: ["MONTHLY", "YEARLY"], required: true },
        planCode: { type: String, required: true },
        paidAt: { type: Date, default: Date.now },
        referenceId: { type: String, required: true }
      }
    ]
  },
  { timestamps: true }
);

subscriptionSchema.index({ status: 1, currentPeriodEnd: 1 });

export const SubscriptionPlanModel = mongoose.model<ISubscriptionPlan>(
  "SubscriptionPlan",
  subscriptionPlanSchema
);
export const SubscriptionModel = mongoose.model<ISubscription>("Subscription", subscriptionSchema);

export const DEFAULT_SAAS_PLANS = [
  {
    code: "FREE" as const,
    name: "Free Starter",
    description: "Ideal for trying Upayog with a single shop or property.",
    monthlyPricePaise: 0,
    yearlyPricePaise: 0,
    maxBusinesses: 5,
    maxEmployeesPerBusiness: 5,
    maxStorageMb: 250,
    features: ["inventory", "sales", "customers", "rental"]
  },
  {
    code: "BASIC" as const,
    name: "Basic Business",
    description: "Full GST billing, purchases, and supplier ledgers for growing shops.",
    monthlyPricePaise: 49900,
    yearlyPricePaise: 499000,
    maxBusinesses: 10,
    maxEmployeesPerBusiness: 20,
    maxStorageMb: 2048,
    features: ["inventory", "sales", "purchases", "customers", "suppliers", "gst", "rental"]
  },
  {
    code: "PROFESSIONAL" as const,
    name: "Professional Multi-Industry",
    description: "Multi-branch operations, jewellery catalogues, gold loans & full ledger accounting.",
    monthlyPricePaise: 149900,
    yearlyPricePaise: 1499000,
    maxBusinesses: 25,
    maxEmployeesPerBusiness: 100,
    maxStorageMb: 10240,
    features: ["all_modules", "jewellery", "gold_loans", "rental", "accounting", "reports"]
  },
  {
    code: "ENTERPRISE" as const,
    name: "Enterprise Group",
    description: "High-volume multi-org enterprises with priority support and custom limits.",
    monthlyPricePaise: 499900,
    yearlyPricePaise: 4999000,
    maxBusinesses: 100,
    maxEmployeesPerBusiness: 500,
    maxStorageMb: 102400,
    features: ["all_modules", "dedicated_sla", "custom_integrations"]
  }
];

export async function ensureSeededPlans() {
  for (const plan of DEFAULT_SAAS_PLANS) {
    await SubscriptionPlanModel.updateOne(
      { code: plan.code },
      { $setOnInsert: plan },
      { upsert: true }
    );
  }
  return SubscriptionPlanModel.find({ isActive: true }).sort({ monthlyPricePaise: 1 });
}
