import crypto from "crypto";
import { ClientSession } from "mongoose";
import { env } from "../../config/env";
import { PAYMENT_MODES } from "../../config/businessCatalog";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError
} from "../../utils/appError";
import { computeGstSplit, computeMilliQtyTotal } from "../../utils/money";
import { runInTransaction } from "../../utils/transaction";
import { TaxRecordModel } from "../accounting/expenseAndTax.model";
import { postBalancedJournalEntry } from "../accounting/accounting.service";
import { recordAuditLog } from "../audit/audit.service";
import { BranchModel } from "../branches/branch.model";
import { BusinessModel } from "../businesses/business.model";
import { CustomerModel } from "../customers/customer.model";
import { applyStockDelta } from "../inventory/inventory.service";
import { ProductModel } from "../inventory/product.model";
import { StockBalanceModel } from "../inventory/stockBalance.model";
import { recordPaymentRecord } from "../payments/payments.service";
import { ISale, ISaleLineSnapshot, SaleItemModel, SaleModel, SalesReturnModel } from "./sale.model";

/**
 * Verifies aggregate requested stock per SKU/variant before allocating an invoice
 * number or inserting a Sale row, preventing orphaned invoices and wasted sequences
 * on standalone MongoDB instances without multi-document rollback.
 */
async function assertStockAvailableForSale(input: {
  businessId: string;
  branchId: string;
  lineSnapshots: ISaleLineSnapshot[];
  allowNegativeStock: boolean;
  session: ClientSession | null;
}) {
  if (input.allowNegativeStock) {
    return;
  }

  const requestedBySku = new Map<string, number>();
  for (const line of input.lineSnapshots) {
    const key = `${line.productId.toString()}::${line.variantSku}`;
    requestedBySku.set(key, (requestedBySku.get(key) ?? 0) + line.quantityMilli);
  }

  const opts = input.session ? { session: input.session } : undefined;
  for (const [key, requestedMilli] of requestedBySku.entries()) {
    const [productId, variantSku] = key.split("::");
    const balance = await StockBalanceModel.findOne(
      {
        businessId: input.businessId,
        branchId: input.branchId,
        productId,
        variantSku
      },
      null,
      opts
    );
    const availableMilli = balance?.quantityMilli ?? 0;
    if (availableMilli - requestedMilli < 0) {
      throw new BadRequestError(
        `Insufficient stock (available ${availableMilli / 1000}, requested ${requestedMilli / 1000})`
      );
    }
  }
}

export interface CreateSaleItemInput {
  productId: string;
  variantSku?: string;
  quantityMilli: number;
  discountPaise?: number;
}

export async function createSaleInvoice(input: {
  businessId: string;
  branchId?: string;
  customerId?: string;
  walkInCustomerName?: string;
  walkInCustomerMobile?: string;
  walkInCustomerState?: string;
  priceTier?: "SELLING" | "WHOLESALE" | "RETAIL";
  items: CreateSaleItemInput[];
  invoiceDiscountPaise: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  paidPaise?: number;
  isGstInvoice?: boolean;
  prescriptionVerified?: boolean;
  prescriptionNotes?: string;
  notes?: string;
  actorUserId: string;
  actorPermissions: Set<string>;
  actorRoleCode: string;
  allowNegativeStock: boolean;
  gstEnabled: boolean;
  requestId?: string;
  ipAddress?: string;
}) {
  const hasAnyDiscount =
    input.invoiceDiscountPaise > 0 || input.items.some((i) => (i.discountPaise ?? 0) > 0);
  if (
    hasAnyDiscount &&
    input.actorRoleCode !== "BUSINESS_OWNER" &&
    !input.actorPermissions.has("sales:discount")
  ) {
    throw new ForbiddenError("You do not have permission (sales:discount) to apply discounts");
  }

  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const business = await BusinessModel.findOne(
      { _id: input.businessId, isDeleted: false },
      null,
      opts
    );
    if (!business) throw new NotFoundError("Business not found");

    const branch = input.branchId
      ? await BranchModel.findOne(
          { _id: input.branchId, businessId: input.businessId, isDeleted: false },
          null,
          opts
        )
      : await BranchModel.findOne(
          { businessId: input.businessId, isDeleted: false },
          null,
          opts
        ).sort({ isPrimary: -1 });
    if (!branch) throw new NotFoundError("Branch not found in this business");

    let customer = null;
    if (input.customerId) {
      customer = await CustomerModel.findOne(
        { _id: input.customerId, businessId: input.businessId, isDeleted: false },
        null,
        opts
      );
      if (!customer) throw new NotFoundError("Customer not found in this business");
    }

    const customerState = customer?.state || input.walkInCustomerState || business.state;
    const isInterState =
      customerState.trim().toLowerCase() !== business.state.trim().toLowerCase();
    const isGstInvoice = input.isGstInvoice ?? input.gstEnabled;

    const lineSnapshots: ISaleLineSnapshot[] = [];
    let subtotalPaise = 0;
    let totalLineDiscountsPaise = 0;
    let requiresPrescription = false;

    for (const reqItem of input.items) {
      const product = await ProductModel.findOne(
        { _id: reqItem.productId, businessId: input.businessId, isDeleted: false },
        null,
        opts
      );
      if (!product) {
        throw new NotFoundError(`Product '${reqItem.productId}' not found in this business`);
      }

      if (product.attributes?.isPrescriptionRequired) {
        requiresPrescription = true;
      }

      const variantSku = (reqItem.variantSku || "DEFAULT").toUpperCase();
      const matchedVariant =
        variantSku !== "DEFAULT"
          ? product.variants.find((v) => v.sku === variantSku)
          : undefined;

      let unitPricePaise = product.sellingPricePaise;
      if (matchedVariant?.sellingPricePaise !== undefined) {
        unitPricePaise = matchedVariant.sellingPricePaise;
      } else if (input.priceTier === "WHOLESALE" && product.wholesalePricePaise > 0) {
        unitPricePaise = product.wholesalePricePaise;
      } else if (input.priceTier === "RETAIL" && product.retailPricePaise > 0) {
        unitPricePaise = product.retailPricePaise;
      }

      const lineGrossPaise = computeMilliQtyTotal(unitPricePaise, reqItem.quantityMilli);
      const lineDiscountPaise = reqItem.discountPaise ?? 0;
      if (lineDiscountPaise > lineGrossPaise) {
        throw new BadRequestError(`Discount exceeds line subtotal for ${product.name}`);
      }

      const lineTaxablePaise = lineGrossPaise - lineDiscountPaise;
      const gstRateBps = isGstInvoice ? product.gstRateBps : 0;
      const tax = computeGstSplit(lineTaxablePaise, gstRateBps, isInterState);

      subtotalPaise += lineGrossPaise;
      totalLineDiscountsPaise += lineDiscountPaise;

      lineSnapshots.push({
        productId: product._id,
        sku: product.sku,
        variantSku,
        productName: product.name,
        hsnCode: product.hsnCode,
        unit: product.unit,
        quantityMilli: reqItem.quantityMilli,
        unitPricePaise,
        discountPaise: lineDiscountPaise,
        taxablePaise: tax.taxablePaise,
        gstRateBps,
        cgstPaise: tax.cgstPaise,
        sgstPaise: tax.sgstPaise,
        igstPaise: tax.igstPaise,
        lineTotalPaise: tax.grandTotalPaise
      });
    }

    if (requiresPrescription) {
      if (
        input.actorRoleCode !== "BUSINESS_OWNER" &&
        !input.actorPermissions.has("medical:dispense_rx")
      ) {
        throw new ForbiddenError(
          "Controlled/prescription medicine requires 'medical:dispense_rx' authorization"
        );
      }
      if (!input.prescriptionVerified) {
        throw new BadRequestError(
          "Prescription verification is mandatory for scheduled/prescription medicines"
        );
      }
    }

    const totalDiscountPaise = totalLineDiscountsPaise + input.invoiceDiscountPaise;
    if (totalDiscountPaise > subtotalPaise) {
      throw new BadRequestError("Total discount cannot exceed invoice subtotal");
    }

    // Pro-rate invoice-level discount cleanly or adjust taxable/tax proportionally
    let taxablePaise = 0;
    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;
    for (const line of lineSnapshots) {
      taxablePaise += line.taxablePaise;
      cgstPaise += line.cgstPaise;
      sgstPaise += line.sgstPaise;
      igstPaise += line.igstPaise;
    }

    if (input.invoiceDiscountPaise > 0 && taxablePaise > 0) {
      const remainingTaxable = taxablePaise - input.invoiceDiscountPaise;
      const ratioBps = Math.round((remainingTaxable * 10000) / taxablePaise);
      taxablePaise = remainingTaxable;
      cgstPaise = Math.round((cgstPaise * ratioBps) / 10000);
      sgstPaise = Math.round((sgstPaise * ratioBps) / 10000);
      igstPaise = Math.round((igstPaise * ratioBps) / 10000);
    }

    const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
    const grandTotalPaise = taxablePaise + totalTaxPaise;

    let paidPaise = 0;
    if (input.paymentMode === "CREDIT") {
      paidPaise = input.paidPaise ?? 0;
    } else if (input.paymentMode === "ONLINE_GATEWAY") {
      // Never mark ONLINE_GATEWAY paid without verified gateway settlement webhook
      paidPaise = 0;
    } else {
      paidPaise = input.paidPaise ?? grandTotalPaise;
    }

    if (paidPaise > grandTotalPaise) {
      throw new BadRequestError("Paid amount cannot exceed invoice grand total");
    }

    const duePaise = grandTotalPaise - paidPaise;
    const status: "PAID" | "PARTIAL" | "ISSUED" =
      duePaise === 0 ? "PAID" : paidPaise > 0 ? "PARTIAL" : "ISSUED";

    await assertStockAvailableForSale({
      businessId: input.businessId,
      branchId: branch._id.toString(),
      lineSnapshots,
      allowNegativeStock: input.allowNegativeStock,
      session
    });

    const seqBusiness = await BusinessModel.findOneAndUpdate(
      { _id: business._id, isDeleted: false },
      { $inc: { invoiceNextSeq: 1 } },
      { new: false, ...opts }
    );
    if (!seqBusiness) {
      throw new NotFoundError("Business not found");
    }

    const seq = seqBusiness.invoiceNextSeq;
    const invoiceNumber = `${seqBusiness.invoicePrefix}-${String(seq).padStart(5, "0")}`;

    const [sale] = await SaleModel.create(
      [
        {
          businessId: business._id,
          branchId: branch._id,
          invoiceNumber,
          invoiceSeq: seq,
          customerId: customer?._id,
          customerSnapshot: {
            name: customer?.name || input.walkInCustomerName || "Walk-in Customer",
            mobile: customer?.mobile || input.walkInCustomerMobile,
            email: customer?.email,
            gstin: customer?.gstin,
            address: customer?.address,
            state: customerState
          },
          businessSnapshot: {
            name: business.name,
            gstin: business.gstin,
            address: business.address,
            city: business.city,
            state: business.state,
            pincode: business.pincode,
            mobile: business.mobile,
            email: business.email
          },
          salespersonUserId: input.actorUserId,
          items: lineSnapshots,
          subtotalPaise,
          discountPaise: totalDiscountPaise,
          taxablePaise,
          cgstPaise,
          sgstPaise,
          igstPaise,
          totalTaxPaise,
          grandTotalPaise,
          paidPaise,
          duePaise,
          isGstInvoice,
          isInterState,
          paymentMode: input.paymentMode,
          status,
          prescriptionVerified: Boolean(input.prescriptionVerified),
          prescriptionNotes: input.prescriptionNotes,
          notes: input.notes
        }
      ],
      opts
    );

    if (!sale) throw new Error("Failed to persist sale invoice");

    // Deduct stock atomically for every item
    for (const line of lineSnapshots) {
      await applyStockDelta({
        businessId: input.businessId,
        branchId: branch._id.toString(),
        productId: line.productId.toString(),
        variantSku: line.variantSku,
        movementType: "SALE",
        quantityDeltaMilli: -line.quantityMilli,
        unitCostPaise: line.unitPricePaise,
        referenceType: "Sale",
        referenceId: sale._id.toString(),
        notes: `Invoice ${invoiceNumber}`,
        actorUserId: input.actorUserId,
        allowNegativeStock: input.allowNegativeStock,
        session
      });
    }

    await SaleItemModel.create(
      lineSnapshots.map((line) => ({
        businessId: business._id,
        saleId: sale._id,
        productId: line.productId,
        sku: line.sku,
        productName: line.productName,
        quantityMilli: line.quantityMilli,
        unitPricePaise: line.unitPricePaise,
        taxablePaise: line.taxablePaise,
        totalTaxPaise: line.cgstPaise + line.sgstPaise + line.igstPaise,
        lineTotalPaise: line.lineTotalPaise,
        invoiceDate: sale.invoiceDate
      })),
      opts
    );

    if (isGstInvoice && (totalTaxPaise > 0 || taxablePaise > 0)) {
      await TaxRecordModel.create(
        [
          {
            businessId: business._id,
            sourceType: "SALE",
            sourceId: sale._id.toString(),
            documentNumber: invoiceNumber,
            partyGstin: customer?.gstin,
            taxDirection: "OUTPUT",
            hsnCode: lineSnapshots[0]?.hsnCode,
            taxablePaise,
            cgstPaise,
            sgstPaise,
            igstPaise,
            totalTaxPaise,
            documentDate: sale.invoiceDate
          }
        ],
        opts
      );
    }

    if (customer && duePaise > 0) {
      customer.outstandingPaise += duePaise;
      await customer.save(opts);
    }

    if (paidPaise > 0) {
      await recordPaymentRecord({
        businessId: input.businessId,
        direction: "INBOUND",
        referenceType: "SALE",
        referenceId: sale._id.toString(),
        partyType: customer ? "CUSTOMER" : undefined,
        partyId: customer?._id.toString(),
        amountPaise: paidPaise,
        paymentMode: input.paymentMode,
        notes: `Invoice ${invoiceNumber}`,
        receivedByUserId: input.actorUserId,
        session
      });
    }

    // Post balanced double-entry accounting journal
    const debitLines: Array<{ accountCode: string; debitPaise: number }> = [];
    if (paidPaise > 0) {
      debitLines.push({
        accountCode: input.paymentMode === "CASH" ? "1000" : "1010",
        debitPaise: paidPaise
      });
    }
    if (duePaise > 0) {
      debitLines.push({ accountCode: "1100", debitPaise: duePaise });
    }

    const creditLines: Array<{ accountCode: string; creditPaise: number }> = [
      { accountCode: "4000", creditPaise: taxablePaise }
    ];
    if (cgstPaise > 0) creditLines.push({ accountCode: "2100", creditPaise: cgstPaise });
    if (sgstPaise > 0) creditLines.push({ accountCode: "2110", creditPaise: sgstPaise });
    if (igstPaise > 0) creditLines.push({ accountCode: "2120", creditPaise: igstPaise });

    await postBalancedJournalEntry({
      businessId: input.businessId,
      entryDate: sale.invoiceDate,
      referenceType: "SALE",
      referenceId: sale._id.toString(),
      narration: `Sales Invoice ${invoiceNumber}`,
      createdByUserId: input.actorUserId,
      lines: [...debitLines, ...creditLines],
      session
    });

    await recordAuditLog({
      businessId: input.businessId,
      actorUserId: input.actorUserId,
      action: "SALE_CREATED",
      resourceType: "Sale",
      resourceId: sale._id.toString(),
      requestId: input.requestId,
      ipAddress: input.ipAddress,
      metadata: { invoiceNumber, grandTotalPaise, duePaise },
      session
    });

    return sale;
  });
}

export async function processSalesReturn(input: {
  businessId: string;
  saleId: string;
  items: Array<{ productId: string; variantSku?: string; quantityMilli: number }>;
  reason: string;
  actorUserId: string;
  allowNegativeStock: boolean;
}) {
  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const sale = await SaleModel.findOne(
      { _id: input.saleId, businessId: input.businessId },
      null,
      opts
    );
    if (!sale) throw new NotFoundError("Sale invoice not found");
    if (sale.status === "CANCELLED") {
      throw new BadRequestError("Cannot process return for a cancelled invoice");
    }

    let totalRefundPaise = 0;
    let totalReturnTaxablePaise = 0;
    let totalReturnCgst = 0;
    let totalReturnSgst = 0;
    let totalReturnIgst = 0;

    const returnItems = [];

    for (const rItem of input.items) {
      const variantSku = (rItem.variantSku || "DEFAULT").toUpperCase();
      const origLine = sale.items.find(
        (li) => li.productId.toString() === rItem.productId && li.variantSku === variantSku
      );
      if (!origLine) {
        throw new BadRequestError("Returned item was not part of the original invoice");
      }
      if (rItem.quantityMilli > origLine.quantityMilli) {
        throw new BadRequestError(`Return quantity exceeds invoiced quantity for ${origLine.productName}`);
      }

      const ratio = rItem.quantityMilli / origLine.quantityMilli;
      const refundPaise = Math.round(origLine.lineTotalPaise * ratio);
      const taxablePart = Math.round(origLine.taxablePaise * ratio);
      const cgstPart = Math.round(origLine.cgstPaise * ratio);
      const sgstPart = Math.round(origLine.sgstPaise * ratio);
      const igstPart = Math.round(origLine.igstPaise * ratio);

      totalRefundPaise += refundPaise;
      totalReturnTaxablePaise += taxablePart;
      totalReturnCgst += cgstPart;
      totalReturnSgst += sgstPart;
      totalReturnIgst += igstPart;

      returnItems.push({
        productId: origLine.productId,
        variantSku,
        quantityMilli: rItem.quantityMilli,
        refundPaise
      });

      await applyStockDelta({
        businessId: input.businessId,
        branchId: sale.branchId.toString(),
        productId: origLine.productId.toString(),
        variantSku,
        movementType: "SALES_RETURN",
        quantityDeltaMilli: rItem.quantityMilli,
        unitCostPaise: origLine.unitPricePaise,
        referenceType: "SalesReturn",
        referenceId: sale._id.toString(),
        notes: input.reason,
        actorUserId: input.actorUserId,
        allowNegativeStock: input.allowNegativeStock,
        session
      });
    }

    const returnNumber = `SRN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const [salesReturn] = await SalesReturnModel.create(
      [
        {
          businessId: input.businessId,
          saleId: sale._id,
          returnNumber,
          items: returnItems,
          totalRefundPaise,
          reason: input.reason,
          processedByUserId: input.actorUserId
        }
      ],
      opts
    );

    sale.status = "RETURNED";
    await sale.save(opts);

    if (sale.customerId) {
      await CustomerModel.updateOne(
        { _id: sale.customerId },
        { $inc: { outstandingPaise: -Math.min(sale.duePaise, totalRefundPaise) } },
        opts
      );
    }

    const totalReturnTax = totalReturnCgst + totalReturnSgst + totalReturnIgst;
    if (sale.isGstInvoice && totalReturnTax > 0) {
      await TaxRecordModel.create(
        [
          {
            businessId: input.businessId,
            sourceType: "CREDIT_NOTE",
            sourceId: salesReturn!._id.toString(),
            documentNumber: returnNumber,
            partyGstin: sale.customerSnapshot.gstin,
            taxDirection: "OUTPUT",
            taxablePaise: -totalReturnTaxablePaise,
            cgstPaise: -totalReturnCgst,
            sgstPaise: -totalReturnSgst,
            igstPaise: -totalReturnIgst,
            totalTaxPaise: -totalReturnTax,
            documentDate: new Date()
          }
        ],
        opts
      );
    }

    const journalLines: Array<{ accountCode: string; debitPaise?: number; creditPaise?: number }> =
      [
        { accountCode: "4000", debitPaise: totalReturnTaxablePaise },
        { accountCode: "1000", creditPaise: totalRefundPaise }
      ];
    if (totalReturnCgst > 0) journalLines.push({ accountCode: "2100", debitPaise: totalReturnCgst });
    if (totalReturnSgst > 0) journalLines.push({ accountCode: "2110", debitPaise: totalReturnSgst });
    if (totalReturnIgst > 0) journalLines.push({ accountCode: "2120", debitPaise: totalReturnIgst });

    await postBalancedJournalEntry({
      businessId: input.businessId,
      referenceType: "SALES_RETURN",
      referenceId: salesReturn!._id.toString(),
      narration: `Sales Return ${returnNumber} for ${sale.invoiceNumber}`,
      createdByUserId: input.actorUserId,
      lines: journalLines,
      session
    });

    return salesReturn;
  });
}

export async function cancelSaleInvoice(
  businessId: string,
  saleId: string,
  reason: string,
  actorUserId: string,
  allowNegativeStock: boolean
) {
  return runInTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const sale = await SaleModel.findOne({ _id: saleId, businessId }, null, opts);
    if (!sale) throw new NotFoundError("Invoice not found");
    if (sale.status === "CANCELLED") {
      throw new BadRequestError("Invoice is already cancelled");
    }

    for (const line of sale.items) {
      await applyStockDelta({
        businessId,
        branchId: sale.branchId.toString(),
        productId: line.productId.toString(),
        variantSku: line.variantSku,
        movementType: "SALES_RETURN",
        quantityDeltaMilli: line.quantityMilli,
        unitCostPaise: line.unitPricePaise,
        referenceType: "SaleCancellation",
        referenceId: sale._id.toString(),
        notes: reason,
        actorUserId,
        allowNegativeStock,
        session
      });
    }

    if (sale.customerId && sale.duePaise > 0) {
      await CustomerModel.updateOne(
        { _id: sale.customerId },
        { $inc: { outstandingPaise: -sale.duePaise } },
        opts
      );
    }

    sale.status = "CANCELLED";
    await sale.save(opts);

    return sale;
  });
}

export function buildInvoiceSharePayload(sale: ISale, channel: "WHATSAPP" | "EMAIL") {
  const totalInr = (sale.grandTotalPaise / 100).toFixed(2);
  const dueInr = (sale.duePaise / 100).toFixed(2);
  const message = `Hello ${sale.customerSnapshot.name}, thank you for shopping at ${sale.businessSnapshot.name}. Invoice ${sale.invoiceNumber} Total: INR ${totalInr}, Paid: INR ${(sale.paidPaise / 100).toFixed(2)}, Due: INR ${dueInr}.`;

  if (channel === "WHATSAPP") {
    const phone = (sale.customerSnapshot.mobile ?? "").replace(/\D/g, "");
    const whatsappUrl = phone
      ? `https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    return {
      channel: "WHATSAPP",
      providerConfigured: Boolean(env.WHATSAPP_PROVIDER),
      deliveryStatus: env.WHATSAPP_PROVIDER
        ? "READY_FOR_CLOUD_API"
        : "SHARE_LINK_GENERATED_NO_CLOUD_API_CONFIGURED",
      whatsappUrl,
      message
    };
  }

  return {
    channel: "EMAIL",
    providerConfigured: Boolean(env.SMTP_HOST),
    deliveryStatus: env.SMTP_HOST ? "QUEUED_FOR_SMTP" : "CONFIG_MISSING_SMTP",
    recipient: sale.customerSnapshot.email ?? null,
    subject: `Invoice ${sale.invoiceNumber} from ${sale.businessSnapshot.name}`,
    message
  };
}
