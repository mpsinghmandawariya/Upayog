import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Health API & MongoDB Integration", () => {
  const app = createApp();

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDatabase();
  });

  it("GET /api/v1/health returns healthy status with database details and requestId", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .set("X-Request-Id", "phase1-health-check");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBe("phase1-health-check");
    expect(response.body.success).toBe(true);
    expect(response.body.requestId).toBe("phase1-health-check");
    expect(response.body.data.status).toBe("healthy");
    expect(response.body.data.database.state).toBe("connected");
    expect(response.body.data.database.databaseName).toBe(mongoose.connection.name);
  });

  it("GET /api/v1/health?includeDetails=false omits database block", async () => {
    const response = await request(app).get("/api/v1/health?includeDetails=false");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.database).toBeUndefined();
  });

  it("GET /api/v1/health?includeDetails=invalid returns 400 VALIDATION_ERROR", async () => {
    const response = await request(app).get("/api/v1/health?includeDetails=invalid");

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/v1/health/db executes live MongoDB ping", async () => {
    const response = await request(app).get("/api/v1/health/db");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.ok).toBe(true);
    expect(typeof response.body.data.latencyMs).toBe("number");
    expect(response.body.data.latencyMs).toBeGreaterThanOrEqual(0);
    expect(response.body.data.serverVersion).toBeTruthy();
  });

  it("verifies real MongoDB collection write and read operations", async () => {
    const db = mongoose.connection.db;
    expect(db).toBeDefined();

    const collection = db!.collection("phase1_verification");
    const insertResult = await collection.insertOne({
      marker: "ubp-phase1",
      createdAt: new Date()
    });
    expect(insertResult.acknowledged).toBe(true);

    const found = await collection.findOne({ _id: insertResult.insertedId });
    expect(found).not.toBeNull();
    expect(found?.marker).toBe("ubp-phase1");
  });

  it("GET /api/v1/unknown returns standardized 404 NOT_FOUND", async () => {
    const response = await request(app).get("/api/v1/nonexistent-endpoint");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
