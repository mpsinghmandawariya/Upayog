import mongoose, { Document, Schema, Types } from "mongoose";

export interface IJewelleryItem extends Document {
  businessId: Types.ObjectId;
  itemCode: string;
  name: string;
  metalType: "GOLD" | "SILVER" | "DIAMOND" | "PLATINUM" | "OTHER";
  purity: string;
  carat?: number;
  grossWeightMg: number;
  stoneWeightMg: number;
  netWeightMg: number;
  makingChargeType: "PER_GRAM" | "FLAT" | "PERCENT";
  makingChargeValue: number;
  wastageBps: number;
  huid?: string;
  photos: string[];
  quantity: number;
  isSold: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const jewelleryItemSchema = new Schema<IJewelleryItem>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    itemCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    metalType: {
      type: String,
      enum: ["GOLD", "SILVER", "DIAMOND", "PLATINUM", "OTHER"],
      default: "GOLD"
    },
    purity: { type: String, required: true, trim: true, uppercase: true },
    carat: { type: Number, min: 1, max: 24 },
    grossWeightMg: { type: Number, required: true, min: 1 },
    stoneWeightMg: { type: Number, default: 0, min: 0 },
    netWeightMg: { type: Number, required: true, min: 1 },
    makingChargeType: {
      type: String,
      enum: ["PER_GRAM", "FLAT", "PERCENT"],
      default: "PER_GRAM"
    },
    makingChargeValue: { type: Number, default: 0, min: 0 },
    wastageBps: { type: Number, default: 0, min: 0 },
    huid: { type: String, trim: true, uppercase: true },
    photos: { type: [String], default: [] },
    quantity: { type: Number, default: 1, min: 0 },
    isSold: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false }
  },
  { timestamps: true }
);

jewelleryItemSchema.index({ businessId: 1, itemCode: 1 }, { unique: true });
jewelleryItemSchema.index({ businessId: 1, isDeleted: 1, isSold: 1, createdAt: -1 });

export interface IGoldRate extends Document {
  businessId: Types.ObjectId;
  metalType: "GOLD" | "SILVER" | "PLATINUM";
  purity: string;
  ratePerGramPaise: number;
  effectiveDate: Date;
  updatedByUserId: Types.ObjectId;
  createdAt: Date;
}

const goldRateSchema = new Schema<IGoldRate>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    metalType: { type: String, enum: ["GOLD", "SILVER", "PLATINUM"], default: "GOLD" },
    purity: { type: String, required: true, trim: true, uppercase: true },
    ratePerGramPaise: { type: Number, required: true, min: 1 },
    effectiveDate: { type: Date, default: Date.now },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

goldRateSchema.index({ businessId: 1, metalType: 1, purity: 1, effectiveDate: -1 });

export interface IJewelleryCatalogue extends Document {
  businessId: Types.ObjectId;
  slug: string;
  title: string;
  description?: string;
  itemIds: Types.ObjectId[];
  showIndicativePrice: boolean;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const catalogueSchema = new Schema<IJewelleryCatalogue>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    itemIds: [{ type: Schema.Types.ObjectId, ref: "JewelleryItem" }],
    showIndicativePrice: { type: Boolean, default: true },
    isPublished: { type: Boolean, default: true }
  },
  { timestamps: true }
);

catalogueSchema.index({ businessId: 1, isPublished: 1 });

export const JewelleryItemModel = mongoose.model<IJewelleryItem>(
  "JewelleryItem",
  jewelleryItemSchema
);
export const GoldRateModel = mongoose.model<IGoldRate>("GoldRate", goldRateSchema);
export const JewelleryCatalogueModel = mongoose.model<IJewelleryCatalogue>(
  "JewelleryCatalogue",
  catalogueSchema
);
