import crypto from "crypto";
import { ClientSession } from "mongoose";
import { env } from "../../config/env";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from "../../utils/appError";
import { runInTransaction } from "../../utils/transaction";
import { postBalancedJournalEntry } from "../accounting/accounting.service";
import { CustomerModel } from "../customers/customer.model";
import { SupplierModel } from "../suppliers/supplier.model";
import { PaymentDirection, PaymentModel, PaymentReferenceType, WebhookEventModel } from "./payment.model";

export interface RecordPaymentInput {
  businessId: string;
  direction: PaymentDirection;
  referenceType: PaymentReferenceType;
  referenceId?: string;
  partyType?: "CUSTOMER" | "SUPPLIER" | "TENANT";
  partyId?: string;
  amountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  status?: "PENDING" | "CAPTURED";
  idempotencyKey?: string;
  gatewayProvider?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  notes?: string;
  receivedByUserId: string;
  session?: ClientSession | null;
}

export async function recordPaymentRecord(input: RecordPaymentInput) {
  const opts = input.session ? { session: input.session } : undefined;
  const idempotencyKey = input.idempotencyKey?.trim() || undefined;

  if (idempotencyKey) {
    const existing = await PaymentModel.findOne(
      {
        businessId: input.businessId,
        idempotencyKey
      },
      null,
      opts
    );
    if (existing) {
      return { payment: existing, idempotentReplay: true };
    }
  }

  const receiptNumber = `RCP-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(5)
    .toString("hex")
    .toUpperCase()}`;

  const [payment] = await PaymentModel.create(
    [
      {
        businessId: input.businessId,
        receiptNumber,
        direction: input.direction,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        partyType: input.partyType,
        partyId: input.partyId,
        amountPaise: input.amountPaise,
        paymentMode: input.paymentMode,
        status: input.status ?? "CAPTURED",
        ...(idempotencyKey ? { idempotencyKey } : {}),
        gatewayProvider: input.gatewayProvider,
        gatewayOrderId: input.gatewayOrderId,
        gatewayPaymentId: input.gatewayPaymentId,
        notes: input.notes,
        receivedByUserId: input.receivedByUserId
      }
    ],
    opts
  );

  if (!payment) {
    throw new Error("Failed to create payment record");
  }

  return { payment, idempotentReplay: false };
}

export async function createGatewayOrderAdapter(input: {
  businessId: string;
  amountPaise: number;
  referenceType: PaymentReferenceType;
  referenceId: string;
  partyType?: "CUSTOMER" | "TENANT";
  partyId?: string;
  idempotencyKey?: string;
  actorUserId: string;
}) {
  const provider = env.PAYMENT_GATEWAY_PROVIDER || "UNCONFIGURED";
  if (env.NODE_ENV === "production" && provider === "UNCONFIGURED") {
    return {
      configured: false,
      errorCode: "CONFIG_MISSING",
      message: "Payment gateway credentials are not configured in production environment"
    };
  }

  const gatewayOrderId = `ord_dev_${crypto.randomBytes(6).toString("hex")}`;

  const { payment } = await recordPaymentRecord({
    businessId: input.businessId,
    direction: "INBOUND",
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    partyType: input.partyType,
    partyId: input.partyId,
    amountPaise: input.amountPaise,
    paymentMode: "ONLINE_GATEWAY",
    status: "PENDING",
    idempotencyKey: input.idempotencyKey,
    gatewayProvider: provider === "UNCONFIGURED" ? "DEV_GATEWAY_ADAPTER" : provider,
    gatewayOrderId,
    notes: "Gateway order created; awaiting verified webhook settlement",
    receivedByUserId: input.actorUserId
  });

  return {
    configured: provider !== "UNCONFIGURED",
    mode: provider === "UNCONFIGURED" ? "DEV_ADAPTER" : "LIVE",
    gatewayOrderId: payment.gatewayOrderId || gatewayOrderId,
    paymentId: payment._id.toString(),
    status: payment.status
  };
}

export function verifyGatewayWebhookHmac(rawPayload: string, signature: string): boolean {
  const secret = env.PAYMENT_WEBHOOK_SECRET || (env.NODE_ENV !== "production" ? "dev-webhook-secret" : "");
  if (!secret || !signature) {
    return false;
  }
  const expected = crypto.createHmac("sha256", secret).update(rawPayload).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const sigBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== sigBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

export async function processPaymentWebhook(input: {
  provider: string;
  eventId: string;
  eventType: string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  amountPaise: number;
  rawBody: string;
  signature: string;
}) {
  const validSig = verifyGatewayWebhookHmac(input.rawBody, input.signature);
  if (!validSig) {
    throw new UnauthorizedError("Invalid payment webhook signature");
  }

  const existingEvent = await WebhookEventModel.findOne({
    provider: input.provider,
    eventId: input.eventId
  });
  if (existingEvent) {
    return { alreadyProcessed: true, eventId: input.eventId };
  }

  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const payment = await PaymentModel.findOne(
      { gatewayOrderId: input.gatewayOrderId },
      null,
      opts
    );
    if (!payment) {
      throw new NotFoundError(`Pending payment for gatewayOrderId '${input.gatewayOrderId}' not found`);
    }

    if (payment.amountPaise !== input.amountPaise) {
      throw new BadRequestError("Webhook amount mismatch against order amount");
    }

    await WebhookEventModel.create(
      [
        {
          provider: input.provider,
          eventId: input.eventId,
          eventType: input.eventType,
          signatureVerified: true,
          payload: JSON.parse(input.rawBody) as Record<string, unknown>
        }
      ],
      opts
    );

    if (payment.status !== "CAPTURED" && input.eventType === "payment.captured") {
      payment.status = "CAPTURED";
      payment.gatewayPaymentId = input.gatewayPaymentId;
      await payment.save(opts);

      await postBalancedJournalEntry({
        businessId: payment.businessId.toString(),
        referenceType: "GATEWAY_SETTLEMENT",
        referenceId: payment._id.toString(),
        narration: `Online payment settled (${payment.receiptNumber})`,
        createdByUserId: payment.receivedByUserId.toString(),
        lines: [
          { accountCode: "1010", debitPaise: payment.amountPaise },
          { accountCode: "1100", creditPaise: payment.amountPaise }
        ],
        session
      });
    }

    return {
      processed: true,
      alreadyProcessed: false,
      paymentId: payment._id.toString(),
      status: payment.status
    };
  });
}

export async function recordCustomerOrSupplierSettlement(input: {
  businessId: string;
  partyType: "CUSTOMER" | "SUPPLIER";
  partyId: string;
  amountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  idempotencyKey?: string;
  notes?: string;
  actorUserId: string;
}) {
  if (input.paymentMode === "ONLINE_GATEWAY") {
    throw new BadRequestError("Use /payments/gateway/order and webhook settlement for online gateway");
  }

  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const cashOrBankCode = input.paymentMode === "CASH" ? "1000" : "1010";

    if (input.partyType === "CUSTOMER") {
      const customer = await CustomerModel.findOne(
        { _id: input.partyId, businessId: input.businessId, isDeleted: false },
        null,
        opts
      );
      if (!customer) throw new NotFoundError("Customer not found");

      const { payment, idempotentReplay } = await recordPaymentRecord({
        businessId: input.businessId,
        direction: "INBOUND",
        referenceType: "CUSTOMER_RECEIPT",
        referenceId: customer._id.toString(),
        partyType: "CUSTOMER",
        partyId: customer._id.toString(),
        amountPaise: input.amountPaise,
        paymentMode: input.paymentMode,
        idempotencyKey: input.idempotencyKey,
        notes: input.notes,
        receivedByUserId: input.actorUserId,
        session
      });

      if (!idempotentReplay) {
        customer.outstandingPaise = Math.max(0, customer.outstandingPaise - input.amountPaise);
        await customer.save(opts);

        await postBalancedJournalEntry({
          businessId: input.businessId,
          referenceType: "CUSTOMER_RECEIPT",
          referenceId: payment._id.toString(),
          narration: `Receipt from ${customer.name} (${payment.receiptNumber})`,
          createdByUserId: input.actorUserId,
          lines: [
            { accountCode: cashOrBankCode, debitPaise: input.amountPaise },
            { accountCode: "1100", creditPaise: input.amountPaise }
          ],
          session
        });
      }

      return { payment, idempotentReplay, remainingOutstandingPaise: customer.outstandingPaise };
    }

    const supplier = await SupplierModel.findOne(
      { _id: input.partyId, businessId: input.businessId, isDeleted: false },
      null,
      opts
    );
    if (!supplier) throw new NotFoundError("Supplier not found");

    const { payment, idempotentReplay } = await recordPaymentRecord({
      businessId: input.businessId,
      direction: "OUTBOUND",
      referenceType: "SUPPLIER_PAYMENT",
      referenceId: supplier._id.toString(),
      partyType: "SUPPLIER",
      partyId: supplier._id.toString(),
      amountPaise: input.amountPaise,
      paymentMode: input.paymentMode,
      idempotencyKey: input.idempotencyKey,
      notes: input.notes,
      receivedByUserId: input.actorUserId,
      session
    });

    if (!idempotentReplay) {
      supplier.outstandingPaise = Math.max(0, supplier.outstandingPaise - input.amountPaise);
      await supplier.save(opts);

      await postBalancedJournalEntry({
        businessId: input.businessId,
        referenceType: "SUPPLIER_PAYMENT",
        referenceId: payment._id.toString(),
        narration: `Payment to ${supplier.name} (${payment.receiptNumber})`,
        createdByUserId: input.actorUserId,
        lines: [
          { accountCode: "2000", debitPaise: input.amountPaise },
          { accountCode: cashOrBankCode, creditPaise: input.amountPaise }
        ],
        session
      });
    }

    return { payment, idempotentReplay, remainingOutstandingPaise: supplier.outstandingPaise };
  });
}

export async function refundPayment(businessId: string, paymentId: string, actorUserId: string, notes?: string) {
  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const original = await PaymentModel.findOne({ _id: paymentId, businessId }, null, opts);
    if (!original) throw new NotFoundError("Payment record not found");
    if (original.status === "REFUNDED") {
      throw new ConflictError("Payment has already been refunded");
    }

    original.status = "REFUNDED";
    await original.save(opts);

    const { payment: refundRecord } = await recordPaymentRecord({
      businessId,
      direction: original.direction === "INBOUND" ? "OUTBOUND" : "INBOUND",
      referenceType: "REFUND",
      referenceId: original._id.toString(),
      partyType: original.partyType,
      partyId: original.partyId?.toString(),
      amountPaise: original.amountPaise,
      paymentMode: original.paymentMode,
      notes: notes ?? `Refund for ${original.receiptNumber}`,
      receivedByUserId: actorUserId,
      session
    });

    const cashOrBank = original.paymentMode === "CASH" ? "1000" : "1010";
    await postBalancedJournalEntry({
      businessId,
      referenceType: "REFUND",
      referenceId: refundRecord._id.toString(),
      narration: `Refund for ${original.receiptNumber}`,
      createdByUserId: actorUserId,
      lines:
        original.direction === "INBOUND"
          ? [
              { accountCode: "4000", debitPaise: original.amountPaise },
              { accountCode: cashOrBank, creditPaise: original.amountPaise }
            ]
          : [
              { accountCode: cashOrBank, debitPaise: original.amountPaise },
              { accountCode: "5000", creditPaise: original.amountPaise }
            ],
      session
    });

    return { original, refundRecord };
  });
}
