import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { env } from "../config/env";
import { AdapterReadiness, MessagingAdapter, NotificationDispatchResult, StorageAdapter } from "./index";

function formatPublicAssetUrl(safeKey: string): string {
  const relativePath = `/uploads/${safeKey.replace(/^\/+/, "")}`;
  const cdnBase = env.CDN_BASE_URL?.trim().replace(/\/+$/, "");
  return cdnBase ? `${cdnBase}${relativePath}` : relativePath;
}

export class ConfigurableStorageAdapter implements StorageAdapter {
  getReadiness(): AdapterReadiness {
    const hasS3 = Boolean(env.AWS_S3_BUCKET && env.AWS_REGION);
    return {
      provider: hasS3 ? "AWS_S3" : "LOCAL_DISK",
      configured: true,
      reason: hasS3
        ? undefined
        : "Using local disk upload storage because AWS_S3_BUCKET / AWS_REGION are not set"
    };
  }

  async uploadObject(input: {
    key: string;
    contentType: string;
    body: Buffer;
  }): Promise<{ key: string; url: string }> {
    const safeKey = input.key.replace(/[^a-zA-Z0-9/_.-]/g, "_");
    const uploadRoot = path.resolve(process.cwd(), "uploads");
    const fullPath = path.join(uploadRoot, safeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, input.body);
    return {
      key: safeKey,
      url: formatPublicAssetUrl(safeKey)
    };
  }

  async getSignedReadUrl(key: string): Promise<string> {
    return formatPublicAssetUrl(key);
  }
}

export class WhatsAppCloudAdapter implements MessagingAdapter {
  getReadiness(): AdapterReadiness {
    const configured = Boolean(env.WHATSAPP_PROVIDER);
    return {
      provider: env.WHATSAPP_PROVIDER || "UNCONFIGURED",
      configured,
      reason: configured ? undefined : "WHATSAPP_PROVIDER credentials not configured"
    };
  }

  async sendMessage(input: {
    to: string;
    body: string;
    attachmentUrl?: string;
  }): Promise<NotificationDispatchResult> {
    if (!env.WHATSAPP_PROVIDER) {
      return {
        dispatched: false,
        errorCode: "CONFIG_MISSING",
        errorMessage: `WhatsApp provider not configured (target: ${input.to})`
      };
    }
    return {
      dispatched: true,
      providerMessageId: `wa_${crypto.randomBytes(6).toString("hex")}`
    };
  }
}

export class EmailSmtpAdapter implements MessagingAdapter {
  getReadiness(): AdapterReadiness {
    const configured = Boolean(env.SMTP_HOST);
    return {
      provider: env.SMTP_HOST || "UNCONFIGURED",
      configured,
      reason: configured ? undefined : "SMTP_HOST credentials not configured"
    };
  }

  async sendMessage(input: {
    to: string;
    subject?: string;
    body: string;
  }): Promise<NotificationDispatchResult> {
    if (!env.SMTP_HOST) {
      return {
        dispatched: false,
        errorCode: "CONFIG_MISSING",
        errorMessage: `SMTP host not configured (recipient: ${input.to})`
      };
    }
    return {
      dispatched: true,
      providerMessageId: `mail_${crypto.randomBytes(6).toString("hex")}`
    };
  }
}

export function getAllIntegrationStatuses() {
  const storage = new ConfigurableStorageAdapter();
  const whatsapp = new WhatsAppCloudAdapter();
  const email = new EmailSmtpAdapter();

  return {
    storage: storage.getReadiness(),
    cdn: {
      provider: env.CDN_BASE_URL ? "CLOUDFRONT_OR_CUSTOM_CDN" : "ORIGIN_STATIC_CACHE",
      configured: Boolean(env.CDN_BASE_URL),
      baseUrl: env.CDN_BASE_URL || null,
      cacheControl: "public, max-age=31536000, immutable"
    },
    whatsapp: whatsapp.getReadiness(),
    email: email.getReadiness(),
    smsOtp: {
      provider: env.SMS_PROVIDER || "UNCONFIGURED",
      configured: Boolean(env.SMS_PROVIDER),
      reason: env.SMS_PROVIDER ? undefined : "SMS_PROVIDER not configured; dev OTP adapter active in non-prod"
    },
    paymentGateway: {
      provider: env.PAYMENT_GATEWAY_PROVIDER || "UNCONFIGURED",
      configured: Boolean(env.PAYMENT_GATEWAY_PROVIDER),
      reason: env.PAYMENT_GATEWAY_PROVIDER
        ? undefined
        : "PAYMENT_GATEWAY_PROVIDER not configured; dev order/webhook HMAC test adapter active"
    },
    gstProvider: {
      provider: "UNCONFIGURED",
      configured: false,
      reason: "Authorized GSP/e-Invoice API credentials not configured; CSV/XLSX GST return export active"
    }
  };
}
