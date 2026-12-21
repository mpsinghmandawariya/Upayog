import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Section 24 Complete 19-Scenario End-to-End Platform Verification", () => {
  const app = createApp();

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
    if (mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDatabase();
  });

  it("executes all 19 core SaaS scenarios from user registration to subscription upgrade and tenant isolation", async () => {
    // 1. Register user
    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Mahesh Enterprises",
      email: "mahesh@upayog.in",
      mobile: "9911223344",
      password: "Password123",
      confirmPassword: "Password123"
    });
    expect(reg.status).toBe(201);
    const token = reg.body.data.tokens.accessToken as string;

    // 2. Create organization
    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Mahesh Holdings" });
    expect(orgRes.status).toBe(201);
    const orgId = orgRes.body.data.organization.id as string;

    // 3. Register textile business
    const textileRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "TEXTILE",
        name: "Mahesh Textile",
        email: "tex@mahesh.in",
        mobile: "9911223345",
        address: "Cloth Market",
        city: "Surat",
        state: "Gujarat",
        pincode: "395002",
        gstin: "24BBBBB0000B1Z5"
      });
    expect(textileRes.status).toBe(201);
    const textileBizId = textileRes.body.data.business.id as string;

    // 4. Add inventory
    const prodRes = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId)
      .send({
        name: "Cotton Kurta Fabric",
        sku: "CKF-100",
        unit: "meter",
        purchasePricePaise: 12000,
        sellingPricePaise: 20000,
        gstRateBps: 500,
        openingStockMilli: 15000
      });
    expect(prodRes.status).toBe(201);
    const prodId = prodRes.body.data.product._id as string;

    // 5. Add customer
    const custRes = await request(app)
      .post("/api/v1/customers")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId)
      .send({ name: "Sita Garments", mobile: "9900112233", state: "Gujarat" });
    expect(custRes.status).toBe(201);
    const custId = custRes.body.data.customer._id as string;

    // 6 & 7. Generate GST invoice with cash payment
    const saleRes = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId)
      .send({
        customerId: custId,
        items: [{ productId: prodId, quantityMilli: 3000 }],
        paymentMode: "CASH"
      });
    expect(saleRes.status).toBe(201);
    expect(saleRes.body.data.sale.cgstPaise).toBe(1500);
    expect(saleRes.body.data.sale.sgstPaise).toBe(1500);
    expect(saleRes.body.data.sale.grandTotalPaise).toBe(63000);

    // 8. Verify stock deduction (15 - 3 = 12m)
    const balRes = await request(app)
      .get(`/api/v1/stock/balances?productId=${prodId}`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId);
    expect(balRes.body.data.balances[0].quantityMilli).toBe(12000);

    // 9. Share invoice via WhatsApp
    const shareRes = await request(app)
      .post(`/api/v1/sales/${saleRes.body.data.sale._id}/share`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId)
      .send({ channel: "WHATSAPP" });
    expect(shareRes.status).toBe(200);
    expect(shareRes.body.data.whatsappUrl).toContain("wa.me");

    // 10 & 12. Register Jewellery business & switch to it
    const jwlRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "JEWELLERY",
        name: "Mahesh Jewellers",
        email: "jwl@mahesh.in",
        mobile: "9911223346",
        address: "Sarafa Bazaar",
        city: "Indore",
        state: "Madhya Pradesh",
        pincode: "452002"
      });
    const jwlBizId = jwlRes.body.data.business.id as string;

    const switchRes = await request(app)
      .post(`/api/v1/businesses/${jwlBizId}/switch`)
      .set("Authorization", `Bearer ${token}`);
    expect(switchRes.status).toBe(200);

    // 11. Verify business isolation (Jewellery context cannot read Textile inventory/customers)
    const jwlInvRes = await request(app)
      .get("/api/v1/inventory")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", jwlBizId);
    expect(jwlInvRes.body.data.products).toHaveLength(0);

    // 13. Create jewellery item
    const jwlItemRes = await request(app)
      .post("/api/v1/jewellery/items")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", jwlBizId)
      .send({
        name: "Gold Ring 22K",
        metalType: "GOLD",
        purity: "22K",
        grossWeightMg: 8000,
        stoneWeightMg: 0,
        makingChargeType: "PER_GRAM",
        makingChargeValue: 40000
      });
    expect(jwlItemRes.status).toBe(201);

    // 14. Gold Loan business & loan creation
    const glBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "GOLD_LOAN",
        name: "Mahesh Gold Finance",
        email: "gl@mahesh.in",
        mobile: "9911223347",
        address: "MG Road",
        city: "Indore",
        state: "Madhya Pradesh",
        pincode: "452001"
      });
    const glBizId = glBizRes.body.data.business.id as string;

    const glCreateRes = await request(app)
      .post("/api/v1/gold-loans")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", glBizId)
      .send({
        customerKyc: {
          fullName: "Mohan Lal",
          mobile: "9898989898",
          address: "Indore",
          idType: "AADHAAR",
          idNumber: "999988887777"
        },
        sanctionedPrincipalPaise: 2500000,
        monthlyInterestBps: 150,
        pledgedItems: [
          {
            itemDescription: "Gold Chain",
            purity: "22K",
            grossWeightMg: 10000,
            netWeightMg: 10000,
            valuationPaise: 5000000
          }
        ]
      });
    expect(glCreateRes.status).toBe(201);

    // 15, 16, 17. Rental business, asset, tenant, agreement & payment
    const rentBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "RENTAL",
        name: "Mahesh Properties",
        email: "rent@mahesh.in",
        mobile: "9911223348",
        address: "Vijay Nagar",
        city: "Indore",
        state: "Madhya Pradesh",
        pincode: "452010"
      });
    const rentBizId = rentBizRes.body.data.business.id as string;

    const assetRes = await request(app)
      .post("/api/v1/rental/assets")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        name: "Apartment 302",
        category: "HOUSE",
        addressOrLocation: "Vijay Nagar, Indore",
        ownerName: "Mahesh",
        ownerMobile: "9911223344",
        defaultMonthlyRentPaise: 1500000
      });
    const tenantRes = await request(app)
      .post("/api/v1/rental/tenants")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({ name: "Anita Verma", mobile: "9876001122" });
    const agrRes = await request(app)
      .post("/api/v1/rental/agreements")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        assetId: assetRes.body.data.asset._id,
        tenantId: tenantRes.body.data.tenant._id,
        rentAmountPaise: 1500000,
        securityDepositPaise: 3000000,
        depositPaidPaise: 3000000,
        startDate: "2026-01-01",
        endDate: "2026-02-28"
      });
    expect(agrRes.status).toBe(201);

    const rentPayRes = await request(app)
      .post("/api/v1/rental/payments")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        scheduleId: agrRes.body.data.schedules[0]._id,
        amountPaise: 1500000,
        paymentMode: "UPI"
      });
    expect(rentPayRes.status).toBe(201);

    // 18. Generate reports across Textile & Rental
    const texDash = await request(app)
      .get("/api/v1/reports/dashboard?range=month")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", textileBizId);
    expect(texDash.status).toBe(200);
    expect(texDash.body.data.kpis.totalSalesPaise).toBe(63000);

    // 19. Upgrade SaaS subscription
    const upgradeRes = await request(app)
      .post("/api/v1/subscriptions/change-plan")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        planCode: "ENTERPRISE",
        billingCycle: "YEARLY"
      });
    expect(upgradeRes.status).toBe(200);
    expect(upgradeRes.body.data.subscription.planCode).toBe("ENTERPRISE");
  });
});
