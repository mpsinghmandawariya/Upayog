import request from "supertest";
import { createApp } from "../../app";

describe("System Metadata & OpenAPI Endpoints", () => {
  const app = createApp();

  it("GET /api/v1/system/meta returns all 11 business categories", async () => {
    const response = await request(app).get("/api/v1/system/meta");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.businessCategories).toHaveLength(11);
    expect(response.body.data.financialPrecision).toBe("integer-paise");
    expect(response.body.data.roles).toContain("BUSINESS_OWNER");
    expect(response.body.data.paymentModes).toContain("UPI");
  });

  it("GET /api/v1/system/meta?category=JEWELLERY filters by single category", async () => {
    const response = await request(app).get("/api/v1/system/meta?category=JEWELLERY");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.businessCategories).toHaveLength(1);
    expect(response.body.data.businessCategories[0].code).toBe("JEWELLERY");
  });

  it("GET /api/v1/system/meta?category=INVALID rejects unknown category via Zod", async () => {
    const response = await request(app).get("/api/v1/system/meta?category=INVALID");

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/v1/openapi.json serves OpenAPI 3.0 specification", async () => {
    const response = await request(app).get("/api/v1/openapi.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths["/health"]).toBeDefined();
  });
});
