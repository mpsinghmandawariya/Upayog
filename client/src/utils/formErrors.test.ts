import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { extractApiError } from "@/services/apiClient";
import { parseFormErrorState } from "./formErrors";

describe("Form Error Extraction & Clear Field Mapping", () => {
  it("extracts backend Zod validation details and maps field keys cleanly", () => {
    const err = new AxiosError(
      "Request failed with status code 400",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          success: false,
          message: "Request validation failed",
          requestId: "req-123",
          error: {
            code: "VALIDATION_ERROR",
            details: [
              { field: "body.mobile", message: "Mobile must be 10 digits" },
              { field: "gstin", message: "Invalid 15-character GSTIN format" }
            ]
          }
        }
      }
    );

    const parsed = extractApiError(err);
    expect(parsed.statusCode).toBe(400);
    expect(parsed.details).toHaveLength(2);
    expect(parsed.fieldErrors.mobile).toBe("Mobile must be 10 digits");
    expect(parsed.fieldErrors.gstin).toBe("Invalid 15-character GSTIN format");
    expect(parsed.message).toContain("Mobile must be 10 digits");
    expect(parsed.message).toContain("Invalid 15-character GSTIN format");

    const formState = parseFormErrorState(err);
    expect(formState.summary).toBe(parsed.message);
    expect(formState.fieldErrors.mobile).toBe("Mobile must be 10 digits");
  });
});
