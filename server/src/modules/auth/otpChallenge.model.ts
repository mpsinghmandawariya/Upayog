import mongoose, { Document, Schema, Types } from "mongoose";

export type OtpChannel = "MOBILE_OTP" | "EMAIL_VERIFY" | "PASSWORD_RESET";

export interface IOtpChallenge extends Document {
  userId?: Types.ObjectId;
  target: string;
  channel: OtpChannel;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const otpChallengeSchema = new Schema<IOtpChallenge>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    target: { type: String, required: true, trim: true, lowercase: true },
    channel: {
      type: String,
      enum: ["MOBILE_OTP", "EMAIL_VERIFY", "PASSWORD_RESET"],
      required: true
    },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    consumedAt: { type: Date }
  },
  { timestamps: true }
);

otpChallengeSchema.index({ target: 1, channel: 1, createdAt: -1 });
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpChallengeModel = mongoose.model<IOtpChallenge>("OtpChallenge", otpChallengeSchema);
