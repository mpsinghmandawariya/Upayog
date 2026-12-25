import mongoose, { Document, Schema, Types } from "mongoose";
import { MEASUREMENT_UNITS } from "../../config/businessCatalog";

export interface IProductVariant {
  sku: string;
  label: string;
  size?: string;
  color?: string;
  modelName?: string;
  imei?: string;
  serialNumber?: string;
  sellingPricePaise?: number;
}

export interface IProduct extends Document {
  businessId: Types.ObjectId;
  categoryId?: Types.ObjectId;
  subcategory?: string;
  name: string;
  productCode: string;
  sku: string;
  barcode?: string;
  imageUrl?: string;
  description?: string;
  purchasePricePaise: number;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  retailPricePaise: number;
  mrpPaise?: number;
  gstRateBps: number;
  hsnCode?: string;
  unit: (typeof MEASUREMENT_UNITS)[number];
  customUnitName?: string;
  minStockMilli: number;
  defaultSupplierId?: Types.ObjectId;
  variants: IProductVariant[];
  attributes: {
    brand?: string;
    size?: string;
    color?: string;
    fabricType?: string;
    design?: string;
    pattern?: string;
    batchNumber?: string;
    expiryDate?: Date;
    manufacturer?: string;
    composition?: string;
    isPrescriptionRequired?: boolean;
    scheduleType?: string;
    wattage?: string;
    voltage?: string;
    warrantyMonths?: number;
    imei?: string;
    serialNumber?: string;
    dimensions?: string;
    storage?: string;
    modelNumber?: string;
  };
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const variantSchema = new Schema<IProductVariant>(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    label: { type: String, required: true, trim: true },
    size: { type: String, trim: true },
    color: { type: String, trim: true },
    modelName: { type: String, trim: true },
    imei: { type: String, trim: true },
    serialNumber: { type: String, trim: true },
    sellingPricePaise: { type: Number, min: 0 }
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category" },
    subcategory: { type: String, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    productCode: { type: String, required: true, trim: true, uppercase: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    barcode: { type: String, trim: true },
    imageUrl: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 1000 },
    purchasePricePaise: { type: Number, required: true, min: 0 },
    sellingPricePaise: { type: Number, required: true, min: 0 },
    wholesalePricePaise: { type: Number, min: 0, default: 0 },
    retailPricePaise: { type: Number, min: 0, default: 0 },
    mrpPaise: { type: Number, min: 0 },
    gstRateBps: { type: Number, min: 0, max: 10000, default: 1800 },
    hsnCode: { type: String, trim: true },
    unit: { type: String, enum: MEASUREMENT_UNITS, default: "piece" },
    customUnitName: { type: String, trim: true },
    minStockMilli: { type: Number, min: 0, default: 5000 },
    defaultSupplierId: { type: Schema.Types.ObjectId, ref: "Supplier" },
    variants: { type: [variantSchema], default: [] },
    attributes: {
      brand: { type: String, trim: true },
      size: { type: String, trim: true },
      color: { type: String, trim: true },
      fabricType: { type: String, trim: true },
      design: { type: String, trim: true },
      pattern: { type: String, trim: true },
      batchNumber: { type: String, trim: true },
      expiryDate: { type: Date },
      manufacturer: { type: String, trim: true },
      composition: { type: String, trim: true },
      isPrescriptionRequired: { type: Boolean, default: false },
      scheduleType: { type: String, trim: true },
      wattage: { type: String, trim: true },
      voltage: { type: String, trim: true },
      warrantyMonths: { type: Number, min: 0 },
      imei: { type: String, trim: true },
      serialNumber: { type: String, trim: true },
      dimensions: { type: String, trim: true },
      storage: { type: String, trim: true },
      modelNumber: { type: String, trim: true }
    },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

productSchema.index({ businessId: 1, sku: 1 }, { unique: true });
productSchema.index({ businessId: 1, productCode: 1 }, { unique: true });
productSchema.index({ businessId: 1, barcode: 1 }, { sparse: true });
productSchema.index({ businessId: 1, isDeleted: 1, createdAt: -1 });
productSchema.index({ businessId: 1, isDeleted: 1, categoryId: 1 });
productSchema.index({ businessId: 1, isDeleted: 1, name: 1 });
productSchema.index({ businessId: 1, "attributes.expiryDate": 1 });

export const ProductModel = mongoose.model<IProduct>("Product", productSchema);
