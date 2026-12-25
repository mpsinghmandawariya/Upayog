import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { connectDatabase, disconnectDatabase } from "../../database/connection";

describe("Security Hardening, Connection Pooling, Database Indexes, Health Probes & CDN", () => {
  const app = createApp();
  let token = "";
  let businessId = "";

  beforeAll(async () => {
    await connectDatabase(env.MONGODB_TEST_URI);
    if (mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.syncIndexes();

    const reg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Security Guard Shop",
      email: "sec@upayog.in",
      mobile: "9666666666",
      password: "Password123",
      confirmPassword: "Password123"
    });
    expect(reg.status).toBe(201);
    token = reg.body.data.tokens.accessToken as string;

    const orgRes = await request(app)
      .post("/api/v1/organizations")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Sec Org" });
    expect(orgRes.status).toBe(201);

    const bizRes = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", `Bearer ${token}`)
      .send({
        organizationId: orgRes.body.data.organization.id,
        businessType: "TEXTILE",
        name: "Sec Fabrics",
        email: "fabrics@upayog.in",
        mobile: "9666666667",
        address: "Ring Road",
        city: "Surat",
        state: "Gujarat",
        pincode: "395002"
      });
    expect(bizRes.status).toBe(201);
    businessId = bizRes.body.data.business.id as string;
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDatabase();
  });

  it("blocks NoSQL operator injection, SQLi payloads, prototype pollution, and escapes unsafe regex queries", async () => {
    // 1. NoSQL $ne login bypass attempt
    const nosqlLogin = await request(app).post("/api/v1/auth/login").send({
      identifier: { $ne: "" },
      password: { $gt: "" }
    });
    expect(nosqlLogin.status).toBe(400);
    expect(nosqlLogin.body.error.code).toBe("VALIDATION_ERROR");

    // 2. Classic SQL injection attempt on login identifier
    const sqliLogin = await request(app).post("/api/v1/auth/login").send({
      identifier: "admin' OR '1'='1",
      password: "Password123"
    });
    expect(sqliLogin.status).toBe(400);
    expect(sqliLogin.body.error.code).toBe("VALIDATION_ERROR");

    // 3. Query-parameter NoSQL operator injection (?search[$regex]=.*)
    const queryOpRes = await request(app)
      .get("/api/v1/inventory?search[$regex]=.*")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(queryOpRes.status).toBe(400);
    expect(queryOpRes.body.error.code).toBe("VALIDATION_ERROR");

    // 4. Stacked SQL statement in search query
    const stackedSqlRes = await request(app)
      .get("/api/v1/customers?search=test; DROP TABLE customers;")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(stackedSqlRes.status).toBe(400);

    // 5. Prototype pollution key in JSON body
    const protoRes = await request(app)
      .post("/api/v1/customers")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId)
      .set("Content-Type", "application/json")
      .send('{"name":"Safe","mobile":"9888888888","__proto__":{"isPlatformSuperAdmin":true}}');
    expect(protoRes.status).toBe(400);

    // 6. Malformed regex metacharacters in search query are escaped cleanly (never 500)
    const regexSearchRes = await request(app)
      .get(`/api/v1/inventory?search=${encodeURIComponent("Silk.*[unclosed(")}`)
      .set("Authorization", `Bearer ${token}`)
      .set("X-Business-Id", businessId);
    expect(regexSearchRes.status).toBe(200);
  });

  it("exposes liveness, readiness, connection pool telemetry, database indexes, and CDN asset cache headers", async () => {
    const liveRes = await request(app).get("/api/v1/health/live");
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.data.alive).toBe(true);
    expect(typeof liveRes.body.data.eventLoopLagMs).toBe("number");

    const readyRes = await request(app).get("/api/v1/health/ready");
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.ready).toBe(true);
    expect(readyRes.body.data.checks.database.ok).toBe(true);
    expect(readyRes.body.data.checks.database.pool.maxPoolSize).toBeGreaterThanOrEqual(5);
    expect(readyRes.body.data.checks.storage.uploadsDirWritable).toBe(true);

    const dbRes = await request(app).get("/api/v1/health/db");
    expect(dbRes.status).toBe(200);
    expect(dbRes.body.data.status.pool.maxPoolSize).toBeGreaterThanOrEqual(5);
    expect(dbRes.body.data.indexes.totalIndexes).toBeGreaterThan(20);

    // Verify static CDN cache & CORP headers on /uploads asset
    const uploadsDir = path.resolve(process.cwd(), "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    const probeFile = path.join(uploadsDir, "cdn-probe-test.txt");
    await fs.writeFile(probeFile, "upayog-cdn-probe", "utf8");
    try {
      const staticRes = await request(app).get("/uploads/cdn-probe-test.txt");
      expect(staticRes.status).toBe(200);
      expect(staticRes.headers["cache-control"]).toContain("immutable");
      expect(staticRes.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    } finally {
      await fs.unlink(probeFile).catch(() => {});
    }
  });
});
