import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Industry Modules: Jewellery, Gold Loans, Rental Management & Medical Rx Guard", () => {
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

  it("handles Jewellery valuation & public catalogue, Gold Loan KYC encryption & release, Rental schedules & payments, and Medical Rx guard", async () => {
    // Setup owner & org
    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Kalyan Owner",
      email: "owner@upayogbiz.in",
      mobile: "9888888888",
      password: "Password123",
      confirmPassword: "Password123"
    });
    const token = reg.body.data.tokens.accessToken as string;

    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Kalyan Holdings" });
    const orgId = orgRes.body.data.organization.id as string;

    // 1. JEWELLERY BUSINESS
    const jwlBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "JEWELLERY",
        name: "Kalyan Jewellers",
        email: "jwl@upayogbiz.in",
        mobile: "9888888881",
        address: "MG Road",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302001"
      });
    const jwlBizId = jwlBizRes.body.data.business.id as string;

    const rateRes = await request(app)
      .post("/api/v1/jewellery/rates")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", jwlBizId)
      .send({ metalType: "GOLD", purity: "22K", ratePerGramPaise: 700000 });
    expect(rateRes.status).toBe(201);

    const itemRes = await request(app)
      .post("/api/v1/jewellery/items")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", jwlBizId)
      .send({
        name: "22K Bridal Necklace",
        metalType: "GOLD",
        purity: "22K",
        carat: 22,
        grossWeightMg: 21000,
        stoneWeightMg: 1000,
        makingChargeType: "PER_GRAM",
        makingChargeValue: 50000,
        wastageBps: 500,
        huid: "HUID123"
      });
    expect(itemRes.status).toBe(201);
    const jwlItemId = itemRes.body.data.item._id as string;
    expect(itemRes.body.data.item.netWeightMg).toBe(20000);

    const catRes = await request(app)
      .post("/api/v1/jewellery/catalogues")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", jwlBizId)
      .send({
        title: "Festive Bridal Collection",
        itemIds: [jwlItemId],
        showIndicativePrice: true
      });
    expect(catRes.status).toBe(201);
    const publicPath = catRes.body.data.publicPath as string;

    const pubRes = await request(app).get(publicPath);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.items[0].valuation.totalIndicativePaise).toBeGreaterThan(0);

    // 2. GOLD LOAN BUSINESS
    const glBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "GOLD_LOAN",
        name: "Kalyan Gold Finance",
        email: "gl@upayogbiz.in",
        mobile: "9888888882",
        address: "Station Road",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302001"
      });
    const glBizId = glBizRes.body.data.business.id as string;

    const loanRes = await request(app)
      .post("/api/v1/gold-loans")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", glBizId)
      .send({
        customerKyc: {
          fullName: "Suresh Kumar",
          mobile: "9444444444",
          address: "Jaipur",
          idType: "AADHAAR",
          idNumber: "123456789012"
        },
        sanctionedPrincipalPaise: 5000000,
        monthlyInterestBps: 150,
        tenureMonths: 12,
        pledgedItems: [
          {
            itemDescription: "Gold Bangles Pair",
            purity: "22K",
            grossWeightMg: 15000,
            netWeightMg: 15000,
            valuationPaise: 9000000
          }
        ]
      });
    expect(loanRes.status).toBe(201);
    const loanId = loanRes.body.data.loan._id as string;
    expect(loanRes.body.data.loan.customerKyc.idNumberMasked).toBe("********9012");

    // Cannot release pledged items before principal is cleared
    const earlyReleaseRes = await request(app)
      .post(`/api/v1/gold-loans/${loanId}/release`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", glBizId);
    expect(earlyReleaseRes.status).toBe(400);

    // Repay full principal + 1 month interest
    const repayRes = await request(app)
      .post(`/api/v1/gold-loans/${loanId}/repayments`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", glBizId)
      .send({
        paymentType: "FULL_SETTLEMENT",
        amountPaise: 5075000,
        interestComponentPaise: 75000,
        principalComponentPaise: 5000000,
        paymentMode: "UPI"
      });
    expect(repayRes.status).toBe(201);
    expect(repayRes.body.data.loan.outstandingPrincipalPaise).toBe(0);

    const releaseRes = await request(app)
      .post(`/api/v1/gold-loans/${loanId}/release`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", glBizId);
    expect(releaseRes.status).toBe(200);

    // 3. RENTAL MANAGEMENT BUSINESS
    const rentBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "RENTAL",
        name: "Kalyan Properties & Equipment",
        email: "rent@upayogbiz.in",
        mobile: "9888888883",
        address: "MI Road",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302001"
      });
    const rentBizId = rentBizRes.body.data.business.id as string;

    const assetRes = await request(app)
      .post("/api/v1/rental/assets")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        name: "Shop No. 14 Ground Floor",
        category: "SHOP",
        addressOrLocation: "MI Road Market, Jaipur",
        ownerName: "Kalyan Owner",
        ownerMobile: "9888888888",
        defaultMonthlyRentPaise: 2500000,
        defaultSecurityDepositPaise: 5000000
      });
    expect(assetRes.status).toBe(201);
    const assetId = assetRes.body.data.asset._id as string;

    const tenantRes = await request(app)
      .post("/api/v1/rental/tenants")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        name: "Mohan Traders",
        mobile: "9333333333",
        idType: "PAN",
        idNumber: "ABCDE1234F"
      });
    expect(tenantRes.status).toBe(201);
    const tenantId = tenantRes.body.data.tenant._id as string;

    const agrRes = await request(app)
      .post("/api/v1/rental/agreements")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        assetId,
        tenantId,
        rentAmountPaise: 2500000,
        securityDepositPaise: 5000000,
        depositPaidPaise: 5000000,
        startDate: "2026-01-01",
        endDate: "2026-03-31",
        paymentFrequency: "MONTHLY",
        dueDayOfMonth: 5
      });
    expect(agrRes.status).toBe(201);
    expect(agrRes.body.data.schedulesCount).toBe(3);
    const firstScheduleId = agrRes.body.data.schedules[0]._id as string;

    // Partial rent payment
    const rentPayRes = await request(app)
      .post("/api/v1/rental/payments")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", rentBizId)
      .send({
        scheduleId: firstScheduleId,
        amountPaise: 1500000,
        paymentMode: "UPI"
      });
    expect(rentPayRes.status).toBe(201);
    expect(rentPayRes.body.data.schedule.status).toBe("PARTIAL");

    // 4. MEDICAL REGULATORY GUARD
    const medBizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgId,
        businessType: "MEDICAL",
        name: "Kalyan Pharmacy",
        email: "med@upayogbiz.in",
        mobile: "9888888884",
        address: "Hospital Road",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302001"
      });
    const medBizId = medBizRes.body.data.business.id as string;

    const rxProdRes = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", medBizId)
      .send({
        name: "Schedule H Antibiotic",
        sku: "RX-001",
        purchasePricePaise: 5000,
        sellingPricePaise: 8000,
        openingStockMilli: 10000,
        attributes: {
          batchNumber: "B101",
          expiryDate: "2027-06-30",
          isPrescriptionRequired: true,
          scheduleType: "Schedule H"
        }
      });
    const rxProdId = rxProdRes.body.data.product._id as string;

    const unverifiedRxSale = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", medBizId)
      .send({
        items: [{ productId: rxProdId, quantityMilli: 1000 }],
        paymentMode: "CASH"
      });
    expect(unverifiedRxSale.status).toBe(400);

    const verifiedRxSale = await request(app)
      .post("/api/v1/sales")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", medBizId)
      .send({
        items: [{ productId: rxProdId, quantityMilli: 1000 }],
        paymentMode: "CASH",
        prescriptionVerified: true,
        prescriptionNotes: "Dr. Verma Rx #4512"
      });
    expect(verifiedRxSale.status).toBe(201);
  });
});
