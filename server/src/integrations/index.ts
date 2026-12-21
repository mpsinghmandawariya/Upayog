/**
 * External service adapter contracts.
 * Concrete provider implementations (AWS S3, WhatsApp Cloud API, Payment Gateways,
 * GST GSP/e-Invoice, Email/SMS) are plugged in during Phases 4-9 without altering domain services.
 * Unconfigured adapters must report missing configuration rather than emitting fake confirmations.
 */

export interface AdapterReadiness {
  provider: string;
  configured: boolean;
  reason?: string;
}

export interface StorageAdapter {
  getReadiness(): AdapterReadiness;
  uploadObject(input: {
    key: string;
    contentType: string;
    body: Buffer;
  }): Promise<{ key: string; url: string }>;
  getSignedReadUrl(key: string, expiresInSeconds?: number): Promise<string>;
}

export interface NotificationDispatchResult {
  dispatched: boolean;
  providerMessageId?: string;
  errorCode?: "CONFIG_MISSING" | "PROVIDER_ERROR";
  errorMessage?: string;
}

export interface MessagingAdapter {
  getReadiness(): AdapterReadiness;
  sendMessage(input: {
    to: string;
    subject?: string;
    body: string;
    attachmentUrl?: string;
  }): Promise<NotificationDispatchResult>;
}

export interface PaymentGatewayAdapter {
  getReadiness(): AdapterReadiness;
  createOrder(input: {
    amountPaise: number;
    currency: "INR";
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<{ orderId: string; provider: string }>;
  verifyWebhookSignature(payload: string, signature: string): boolean;
}
