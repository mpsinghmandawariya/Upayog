import mongoose, { Document, Schema, Types } from "mongoose";

export interface IAttachment extends Document {
  businessId?: Types.ObjectId;
  entityType: string;
  entityId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: "AWS_S3" | "LOCAL_DISK";
  storageKey: string;
  url: string;
  uploadedByUserId: Types.ObjectId;
  createdAt: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    storageProvider: { type: String, enum: ["AWS_S3", "LOCAL_DISK"], required: true },
    storageKey: { type: String, required: true },
    url: { type: String, required: true },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

attachmentSchema.index({ businessId: 1, entityType: 1, entityId: 1 });

export const AttachmentModel = mongoose.model<IAttachment>("Attachment", attachmentSchema);
