import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";
import { UserModel } from "../auth/user.model";

describe("Reports, Notifications, SaaS Subscriptions & Super-Admin Boundary", () => {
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

  it("validates reports, reminder scanner, subscription upgrades, and strict Super-Admin isolation", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Normal Tenant Owner",
      email: "tenant@upayog.in",
      mobile: "9000000001",
      password: "Password123",
      confirmPassword: "Password123"
    });
    const tenantToken = reg.body.data.tokens.accessToken as string;

    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${tenantToken}`)
      .send({ name: "Tenant Corp" });
    const orgId = orgRes.body.data.organization.id as string;

    const bizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${tenantToken}`)
      .send({
        organizationId: orgId,
        businessType: "GROCERY",
        name: "Tenant Mart",
        email: "mart@upayog.in",
        mobile: "9000000002",
        address: "Sector 14",
        city: "Gurugram",
        state: "Haryana",
        pincode: "122001"
      });
    const businessId = bizRes.body.data.business.id as string;

    // Add low-stock item to trigger reminder scanner
    await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${tenantToken}`)
      .set("X-Business-Id", businessId)
      .send({
        name: "Organic Rice 5kg",
        sku: "RICE-5KG",
        unit: "packet",
        purchasePricePaise: 30000,
        sellingPricePaise: 38000,
        openingStockMilli: 2000,
        minStockMilli: 5000
      });

    // Scan reminders & list notifications
    const scanRes = await request(app)
      .post("/api/v1/notifications/scan-reminders")
      .set("Authorization", `Bearer ${tenantToken}`)
      .set("X-Business-Id", businessId);
    expect(scanRes.status).toBe(200);
    expect(scanRes.body.data.generatedCount).toBeGreaterThanOrEqual(1);

    const notifListRes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${tenantToken}`)
      .set("X-Business-Id", businessId);
    expect(notifListRes.status).toBe(200);
    expect(notifListRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    // Dashboard reports + CSV export
    const dashRes = await request(app)
      .get("/api/v1/reports/dashboard?range=month")
      .set("Authorization", `Bearer ${tenantToken}`)
      .set("X-Business-Id", businessId);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.lowStockCount).toBe(1);

    const csvRes = await request(app)
      .get("/api/v1/reports/export?format=csv")
      .set("Authorization", `Bearer ${tenantToken}`)
      .set("X-Business-Id", businessId);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");

    // SaaS Subscriptions
    const plansRes = await request(app).get("/api/v1/subscriptions/plans");
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.data.plans).toHaveLength(4);

    const upgradeRes = await request(app)
      .post("/api/v1/subscriptions/change-plan")
      .set("Authorization", `Bearer ${tenantToken}`)
      .send({
        organizationId: orgId,
        planCode: "PROFESSIONAL",
        billingCycle: "YEARLY"
      });
    expect(upgradeRes.status).toBe(200);
    expect(upgradeRes.body.data.subscription.planCode).toBe("PROFESSIONAL");

    // Normal user CANNOT access Super-Admin portal
    const forbiddenAdminRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${tenantToken}`);
    expect(forbiddenAdminRes.status).toBe(403);

    // Register Super-Admin user and verify admin portal
    const adminReg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Platform Admin",
      email: "superadmin@upayog.in",
      mobile: "9000000099",
      password: "Password123",
      confirmPassword: "Password123"
    });
    const adminUserId = adminReg.body.data.user.id as string;
    const adminToken = adminReg.body.data.tokens.accessToken as string;

    await UserModel.updateOne({ _id: adminUserId }, { $set: { isPlatformSuperAdmin: true } });

    const adminOverviewRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminOverviewRes.status).toBe(200);
    expect(adminOverviewRes.body.data.stats.totalOrganizations).toBe(1);
    expect(adminOverviewRes.body.data.stats.totalBusinesses).toBe(1);
    expect(adminOverviewRes.body.data.stats.totalSubscriptionRevenuePaise).toBe(1499000);
  });
});
