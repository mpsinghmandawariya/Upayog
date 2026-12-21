import { z } from "zod";

const mobileSchema = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid mobile number (10-15 digits)");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
    email: z.string().trim().email("Enter a valid email address").toLowerCase(),
    mobile: mobileSchema,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password cannot exceed 72 characters")
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one digit"),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  password: z.string().min(1, "Password is required")
});

export const sendOtpSchema = z.object({
  target: z.string().trim().min(3, "Email or mobile number is required"),
  channel: z.enum(["MOBILE_OTP", "EMAIL_VERIFY"])
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(3, "Email or mobile number is required"),
  channel: z.enum(["MOBILE_OTP", "EMAIL_VERIFY"]),
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit code")
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, "Registered email or mobile number is required")
});

export const resetPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3, "Email or mobile number is required"),
    otp: z.string().trim().regex(/^\d{6}$/, "Reset code must be 6 digits"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(72)
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one digit"),
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10).optional()
});
