import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Multi-Tenant Organization, Business Switcher, Employees & Isolation", () => {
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

  it("supports multiple businesses per org, business switching, employee RBAC, and strict tenant isolation", async () => {
    // Register Owner A
    const ownerARes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Rajesh Sharma",
      email: "rajesh@abcholdings.in",
      mobile: "9111111111",
      password: "Password123",
      confirmPassword: "Password123"
    });
    expect(ownerARes.status).toBe(201);
    const tokenA = ownerARes.body.data.tokens.accessToken as string;

    // Register unrelated Owner B
    const ownerBRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Vikram Mehta",
      email: "vikram@othercorp.in",
      mobile: "9222222222",
      password: "Password123",
      confirmPassword: "Password123"
    });
    expect(ownerBRes.status).toBe(201);
    const tokenB = ownerBRes.body.data.tokens.accessToken as string;

    // Owner A creates Organization
    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "ABC Enterprises Group" });
    expect(orgRes.status).toBe(201);
    const orgId = orgRes.body.data.organization.id as string;

    // Owner A creates Business 1: ABC Textile
    const textileRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        organizationId: orgId,
        businessType: "TEXTILE",
        name: "ABC Textile",
        email: "textile@abc.in",
        mobile: "9111111112",
        address: "Ring Road Market",
        city: "Surat",
        state: "Gujarat",
        pincode: "395002"
      });
    expect(textileRes.status).toBe(201);
    const textileBizId = textileRes.body.data.business.id as string;
    const textileBranchId = textileRes.body.data.primaryBranch.id as string;

    // Owner A creates Business 2: ABC Jewellery
    const jewelleryRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        organizationId: orgId,
        businessType: "JEWELLERY",
        name: "ABC Jewellery",
        email: "jewellery@abc.in",
        mobile: "9111111113",
        address: "Zaveri Bazaar",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400002"
      });
    expect(jewelleryRes.status).toBe(201);
    const jewelleryBizId = jewelleryRes.body.data.business.id as string;

    // Owner A lists and switches businesses
    const listBizRes = await request(app)
      .get("/api/v1/businesses")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(listBizRes.status).toBe(200);
    expect(listBizRes.body.data.businesses).toHaveLength(2);

    const switchRes = await request(app)
      .post(`/api/v1/businesses/${jewelleryBizId}/switch`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.business.businessType).toBe("JEWELLERY");
    expect(switchRes.body.data.configuration.enabledModules).toContain("jewellery");

    // Cross-tenant isolation: Owner B CANNOT access ABC Textile
    const leakAttempt1 = await request(app)
      .get(`/api/v1/businesses/${textileBizId}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(leakAttempt1.status).toBe(403);

    const leakAttempt2 = await request(app)
      .get("/api/v1/employees")
      .set("Authorization", `Bearer ${tokenB}`)
      .set("X-Business-Id", textileBizId);
    expect(leakAttempt2.status).toBe(403);

    // Owner A fetches roles in ABC Textile and adds a Merchant employee
    const rolesRes = await request(app)
      .get("/api/v1/roles")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("X-Business-Id", textileBizId);
    expect(rolesRes.status).toBe(200);
    const merchantRole = (rolesRes.body.data.roles as Array<{ _id: string; code: string }>).find(
      (r) => r.code === "MERCHANT"
    );
    expect(merchantRole).toBeDefined();

    const addEmpRes = await request(app)
      .post("/api/v1/employees")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("X-Business-Id", textileBizId)
      .send({
        fullName: "Kiran Merchant",
        email: "kiran@abc.in",
        mobile: "9333333333",
        password: "Merchant123",
        designation: "Counter Merchant",
        roleId: merchantRole!._id,
        branchIds: [textileBranchId],
        isSalesperson: true
      });
    expect(addEmpRes.status).toBe(201);

    // Merchant logs in and has access to ABC Textile branches, NOT ABC Jewellery, NOT employees:manage
    const empLoginRes = await request(app).post("/api/v1/auth/login").send({
      identifier: "kiran@abc.in",
      password: "Merchant123"
    });
    expect(empLoginRes.status).toBe(200);
    const empToken = empLoginRes.body.data.tokens.accessToken as string;

    const empBranchesRes = await request(app)
      .get("/api/v1/branches")
      .set("Authorization", `Bearer ${empToken}`)
      .set("X-Business-Id", textileBizId);
    expect(empBranchesRes.status).toBe(200);

    const empForbiddenBizRes = await request(app)
      .get("/api/v1/branches")
      .set("Authorization", `Bearer ${empToken}`)
      .set("X-Business-Id", jewelleryBizId);
    expect(empForbiddenBizRes.status).toBe(403);

    const empForbiddenManageRes = await request(app)
      .post("/api/v1/branches")
      .set("Authorization", `Bearer ${empToken}`)
      .set("X-Business-Id", textileBizId)
      .send({
        name: "Unauthorized Branch",
        code: "UNAUTH",
        mobile: "9444444444",
        address: "Test St",
        city: "Surat",
        state: "Gujarat",
        pincode: "395002"
      });
    expect(empForbiddenManageRes.status).toBe(403);

    // Owner updates UPI ID & Employee records Attendance + Owner marks attendance
    const upiUpdateRes = await request(app)
      .patch(`/api/v1/businesses/${textileBizId}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .set("X-Business-Id", textileBizId)
      .send({ upiId: "abctextile@okicici", upiPayeeName: "ABC Textile Shop" });
    expect(upiUpdateRes.status).toBe(200);
    expect(upiUpdateRes.body.data.business.upiId).toBe("abctextile@okicici");

    const selfCheckInRes = await request(app)
      .post("/api/v1/employees/attendance/self-checkin")
      .set("Authorization", `Bearer ${empToken}`)
      .set("X-Business-Id", textileBizId);
    expect(selfCheckInRes.status).toBe(200);
    expect(selfCheckInRes.body.data.attendance.status).toBe("PRESENT");

    const attListRes = await request(app)
      .get("/api/v1/employees/attendance")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("X-Business-Id", textileBizId);
    expect(attListRes.status).toBe(200);
    expect(attListRes.body.data.summary.present).toBeGreaterThanOrEqual(1);
  });
});
