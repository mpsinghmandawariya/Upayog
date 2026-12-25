import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  API_PREFIX: z.string().startsWith("/").default("/api/v1"),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  CDN_BASE_URL: z.string().trim().optional(),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/ubp_dev"),
  MONGODB_TEST_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/ubp_test"),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(5).max(500).default(25),
  MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(100).default(2),
  MONGODB_MAX_IDLE_TIME_MS: z.coerce.number().int().min(1000).max(600000).default(60000),
  MONGODB_WAIT_QUEUE_TIMEOUT_MS: z.coerce.number().int().min(500).max(120000).default(10000),
  MONGODB_SOCKET_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(45000),
  MONGODB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("upayog-dev-access-secret-change-in-production"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("upayog-dev-refresh-secret-change-in-production"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(14).default(10),
  KYC_ENCRYPTION_KEY: z
    .string()
    .min(16)
    .default("upayog-dev-kyc-aes256-key-change-in-prod"),
  OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  ALLOW_DEV_OTP_ECHO: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  WHATSAPP_PROVIDER: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMS_PROVIDER: z.string().optional(),
  PAYMENT_GATEWAY_PROVIDER: z.string().optional(),
  PAYMENT_WEBHOOK_SECRET: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  AWS_REGION: z.string().optional()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.errors
    .map((err) => `${err.path.join(".")}: ${err.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

if (parsed.data.NODE_ENV === "production") {
  if (
    parsed.data.JWT_ACCESS_SECRET.includes("change-in-production") ||
    parsed.data.JWT_REFRESH_SECRET.includes("change-in-production") ||
    parsed.data.KYC_ENCRYPTION_KEY.includes("change-in-prod")
  ) {
    throw new Error("Production secrets must be explicitly set and must not use development defaults");
  }
}

export const env = parsed.data;
export type AppEnv = typeof env;
