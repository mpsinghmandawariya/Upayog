import fs from "fs";
import path from "path";
import YAML from "yaml";
import { logger } from "./logger";

const FALLBACK_SPEC: Record<string, unknown> = {
  openapi: "3.0.3",
  info: {
    title: "Upayog — Unified Business Management SaaS API",
    version: "1.0.0"
  },
  paths: {}
};

export function loadOpenApiSpec(): Record<string, unknown> {
  const candidates = [
    path.resolve(process.cwd(), "../documentation/openapi.yaml"),
    path.resolve(process.cwd(), "documentation/openapi.yaml")
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = YAML.parse(raw) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch (err) {
        logger.warn("Failed to parse OpenAPI YAML; falling back to minimal spec", {
          filePath,
          error: err instanceof Error ? err.message : "Unknown parse error"
        });
      }
    }
  }

  return FALLBACK_SPEC;
}
