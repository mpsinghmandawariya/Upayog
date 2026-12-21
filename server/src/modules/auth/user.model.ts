import mongoose, { Document, Schema } from "mongoose";

export interface IUser extends Document {
  fullName: string;
  email: string;
  mobile: string;
  passwordHash: string;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  isActive: boolean;
  isPlatformSuperAdmin: boolean;
  avatarUrl?: string;
  lastLoginAt?: Date;
  passwordChangedAt?: Date;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true },
    isEmailVerified: { type: Boolean, default: false },
    isMobileVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isPlatformSuperAdmin: { type: Boolean, default: false },
    avatarUrl: { type: String, trim: true },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
    tokenVersion: { type: Number, default: 0 }
  },
  { timestamps: true }
);

userSchema.index({ isPlatformSuperAdmin: 1, isActive: 1 });

export const UserModel = mongoose.model<IUser>("User", userSchema);
