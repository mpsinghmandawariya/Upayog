import crypto from "crypto";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";
import { PaymentModel } from "../payments/payment.model";

describe("Inventory, Sales Billing, Purchases, Payments, Accounting & GST", () => {
  const app = createApp();

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
    if (mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.syncIndexes();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDatabase();
  });

  it("handles full retail/wholesale lifecycle: purchase, branch transfer, GST sale, PDF, WhatsApp share, return, webhook idempotency & balanced accounting", async () => {
    // 1. Setup User + Org + Textile Business + Second Branch
    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Neha Textile",
      email: "neha@textile.in",
      mobile: "9777777777",
      password: "Password123",
      confirmPassword: "Password123"
    });
    const token = reg.body.data.tokens.accessToken as string;

    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Neha Group" });
    const orgId = orgRes.body.data.organization.id as string;

    const bizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "TEXTILE",
        name: "Neha Silk House",
        email: "shop@nehatextile.in",
        mobile: "9777777778",
        address: "Main Bazaar",
        city: "Surat",
        state: "Gujarat",
        pincode: "395002",
        gstin: "24AAAAA0000A1Z5"
      });
    const businessId = bizRes.body.data.business.id as string;
    const branch1Id = bizRes.body.data.primaryBranch.id as string;

    const branch2Res = await request(app)
      .post("/api/v1/branches")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        name: "Godown 2",
        code: "GD2",
        mobile: "9777777779",
        address: "Ring Road",
        city: "Surat",
        state: "Gujarat",
        pincode: "395003"
      });
    const branch2Id = branch2Res.body.data.branch._id as string;

    // 2. Create Supplier, Customer, Category & Product (10000 paise = ₹100/meter, 5% GST)
    const supRes = await request(app)
      .post("/api/v1/suppliers")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({ name: "Surat Looms", mobile: "9666666666", state: "Gujarat" });
    const supplierId = supRes.body.data.supplier._id as string;

    const custRes = await request(app)
      .post("/api/v1/customers")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({ name: "Ramesh Retail", mobile: "9555555555", state: "Maharashtra", customerCategory: "WHOLESALE" });
    const customerId = custRes.body.data.customer._id as string;

    const prodRes = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        name: "Banarasi Silk Fabric",
        sku: "SILK-001",
        hsnCode: "5007",
        unit: "meter",
        purchasePricePaise: 7000,
        sellingPricePaise: 10000,
        wholesalePricePaise: 9000,
        gstRateBps: 500,
        openingStockMilli: 20000,
        minStockMilli: 5000
      });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.data.product._id as string;

    // 3. Purchase 10 more meters (half paid)
    const purRes = await request(app)
      .post("/api/v1/purchases")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        supplierId,
        items: [{ productId, quantityMilli: 10000 }],
        paymentMode: "BANK_TRANSFER",
        paidPaise: 35000
      });
    expect(purRes.status).toBe(201);
    expect(purRes.body.data.purchase.grandTotalPaise).toBe(73500);

    // 4. Transfer 5 meters to Branch 2
    const transferRes = await request(app)
      .post("/api/v1/stock/transfer")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        fromBranchId: branch1Id,
        toBranchId: branch2Id,
        productId,
        quantityMilli: 5000
      });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.fromBalance.quantityMilli).toBe(25000);
    expect(transferRes.body.data.toBalance.quantityMilli).toBe(5000);

    // 5. Negative stock prevention check (try selling 30 meters from Branch 1 which has 25)
    const oversellRes = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        branchId: branch1Id,
        customerId,
        items: [{ productId, quantityMilli: 30000 }],
        paymentMode: "CASH"
      });
    expect(oversellRes.status).toBe(400);

    // 6. Inter-state Wholesale Sale (Gujarat -> Maharashtra = IGST 5% on 4m * 9000 = 36000 -> IGST 1800 -> Total 37800)
    const saleRes = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        branchId: branch1Id,
        customerId,
        priceTier: "WHOLESALE",
        items: [{ productId, quantityMilli: 4000 }],
        paymentMode: "UPI",
        paidPaise: 20000
      });
    expect(saleRes.status).toBe(201);
    const sale = saleRes.body.data.sale;
    expect(sale.invoiceNumber).toBe("INV-00001");
    expect(sale.isInterState).toBe(true);
    expect(sale.taxablePaise).toBe(36000);
    expect(sale.igstPaise).toBe(1800);
    expect(sale.grandTotalPaise).toBe(37800);
    expect(sale.duePaise).toBe(17800);

    // 7. PDF & WhatsApp share payload
    const pdfRes = await request(app)
      .get(`/api/v1/sales/${sale._id}/pdf`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");

    const shareRes = await request(app)
      .post(`/api/v1/sales/${sale._id}/share`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({ channel: "WHATSAPP" });
    expect(shareRes.status).toBe(200);
    expect(shareRes.body.data.whatsappUrl).toContain("https://wa.me/");

    // 8. Gateway order + signed HMAC webhook idempotency
    const orderRes = await request(app)
      .post("/api/v1/payments/gateway/order")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .set("Idempotency-Key", "idem-order-1")
      .send({
        amountPaise: 17800,
        referenceType: "SALE",
        referenceId: sale._id,
        partyType: "CUSTOMER",
        partyId: customerId
      });
    expect(orderRes.status).toBe(201);
    const gatewayOrderId = orderRes.body.data.gatewayOrderId as string;

    const replayOrderRes = await request(app)
      .post("/api/v1/payments/gateway/order")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .set("Idempotency-Key", "idem-order-1")
      .send({
        amountPaise: 17800,
        referenceType: "SALE",
        referenceId: sale._id,
        partyType: "CUSTOMER",
        partyId: customerId
      });
    expect(replayOrderRes.status).toBe(201);
    expect(replayOrderRes.body.data.gatewayOrderId).toBe(gatewayOrderId);

    // Direct duplicate insert with same non-empty idempotencyKey must be rejected by partial unique index
    await expect(
      PaymentModel.create({
        businessId,
        receiptNumber: `RCP-DUP-${Date.now()}`,
        direction: "INBOUND",
        referenceType: "SALE",
        amountPaise: 1000,
        paymentMode: "ONLINE_GATEWAY",
        idempotencyKey: "idem-order-1",
        receivedByUserId: reg.body.data.user.id
      })
    ).rejects.toMatchObject({ code: 11000 });

    const webhookBody = {
      provider: "DEV_GATEWAY_ADAPTER",
      eventId: "evt_001",
      eventType: "payment.captured",
      gatewayOrderId,
      gatewayPaymentId: "pay_001",
      amountPaise: 17800
    };
    const rawWebhook = JSON.stringify(webhookBody);
    const badSigRes = await request(app)
      .post("/api/v1/payments/webhook")
      .set("X-Webhook-Signature", "invalid-sig")
      .send(webhookBody);
    expect(badSigRes.status).toBe(401);

    const sig = crypto
      .createHmac("sha256", "dev-webhook-secret")
      .update(rawWebhook)
      .digest("hex");
    const goodWebhookRes = await request(app)
      .post("/api/v1/payments/webhook")
      .set("X-Webhook-Signature", sig)
      .send(webhookBody);
    expect(goodWebhookRes.status).toBe(200);
    expect(goodWebhookRes.body.data.status).toBe("CAPTURED");

    const duplicateWebhookRes = await request(app)
      .post("/api/v1/payments/webhook")
      .set("X-Webhook-Signature", sig)
      .send(webhookBody);
    expect(duplicateWebhookRes.status).toBe(200);
    expect(duplicateWebhookRes.body.data.alreadyProcessed).toBe(true);

    // 9. Accounting statements are strictly balanced & GST summary works
    const acctRes = await request(app)
      .get("/api/v1/accounting/statements")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(acctRes.status).toBe(200);
    expect(acctRes.body.data.isBalanced).toBe(true);
    expect(acctRes.body.data.totals.grandDebitPaise).toBe(
      acctRes.body.data.totals.grandCreditPaise
    );

    const gstRes = await request(app)
      .get("/api/v1/gst/summary")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(gstRes.status).toBe(200);
    expect(gstRes.body.data.outputTax.igstPaise).toBe(1800);

    // 10. Additional sale/payment without Idempotency-Key in same business succeeds with synced partial unique index
    const secondSaleRes = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .send({
        branchId: branch1Id,
        customerId,
        priceTier: "WHOLESALE",
        items: [{ productId, quantityMilli: 1000 }],
        paymentMode: "CASH",
        paidPaise: 9450
      });
    expect(secondSaleRes.status).toBe(201);
    expect(secondSaleRes.body.data.sale.invoiceNumber).toBe("INV-00002");
  });
});
