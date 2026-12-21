import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Authentication, OTP, Sessions & User Profile", () => {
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

  it("completes registration, OTP verification, login, refresh token rotation, reuse detection, and password reset", async () => {
    // 1. Register user
    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Aarav Patel",
      email: "aarav@upayog.in",
      mobile: "9876543210",
      password: "Password123",
      confirmPassword: "Password123"
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.user.email).toBe("aarav@upayog.in");
    expect(regRes.body.data.tokens.accessToken).toBeTruthy();

    const initialRefresh = regRes.body.data.tokens.refreshToken as string;
    const mobileOtp = regRes.body.data.verification.mobileOtp.devOtpCode as string;
    expect(mobileOtp).toMatch(/^\d{6}$/);

    // 2. Duplicate registration rejected with 409
    const dupRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Aarav Duplicate",
      email: "aarav@upayog.in",
      mobile: "9876543210",
      password: "Password123",
      confirmPassword: "Password123"
    });
    expect(dupRes.status).toBe(409);

    // 3. Verify mobile OTP
    const verifyRes = await request(app).post("/api/v1/auth/verify-otp").send({
      target: "9876543210",
      channel: "MOBILE_OTP",
      otp: mobileOtp
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isMobileVerified).toBe(true);

    // 4. Refresh token rotation
    const refreshRes = await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: initialRefresh
    });
    expect(refreshRes.status).toBe(200);
    const rotatedRefresh = refreshRes.body.data.tokens.refreshToken as string;
    const rotatedAccess = refreshRes.body.data.tokens.accessToken as string;
    expect(rotatedRefresh).not.toBe(initialRefresh);

    // 5. Reusing old refresh token triggers family revocation
    const reuseRes = await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: initialRefresh
    });
    expect(reuseRes.status).toBe(401);

    // 6. Rotated token is now also revoked because family was compromised
    const revokedFamilyRes = await request(app).post("/api/v1/auth/refresh").send({
      refreshToken: rotatedRefresh
    });
    expect(revokedFamilyRes.status).toBe(401);

    // 7. Login with mobile number works
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      identifier: "9876543210",
      password: "Password123"
    });
    expect(loginRes.status).toBe(200);
    const activeAccess = loginRes.body.data.tokens.accessToken as string;

    // 8. Fetch & update user profile
    const meRes = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${activeAccess}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.fullName).toBe("Aarav Patel");

    const patchRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${activeAccess}`)
      .send({ fullName: "Aarav M. Patel" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.fullName).toBe("Aarav M. Patel");

    // 9. Forgot + Reset Password
    const forgotRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ identifier: "aarav@upayog.in" });
    expect(forgotRes.status).toBe(200);
    const resetOtp = forgotRes.body.data.devOtpCode as string;

    const resetRes = await request(app).post("/api/v1/auth/reset-password").send({
      identifier: "aarav@upayog.in",
      otp: resetOtp,
      newPassword: "NewPassword123",
      confirmPassword: "NewPassword123"
    });
    expect(resetRes.status).toBe(200);

    // 10. Old token rejected after password reset & new password works
    const staleMeRes = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${rotatedAccess}`);
    expect(staleMeRes.status).toBe(401);

    const reloginRes = await request(app).post("/api/v1/auth/login").send({
      identifier: "aarav@upayog.in",
      password: "NewPassword123"
    });
    expect(reloginRes.status).toBe(200);
  });
});
