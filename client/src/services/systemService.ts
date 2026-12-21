import {
  createApiResponseSchema,
  dbDiagnosticsSchema,
  DbDiagnostics,
  platformMetadataSchema,
  PlatformMetadata,
  serviceHealthSchema,
  ServiceHealth
} from "@/schemas/system.schema";
import { apiClient } from "./apiClient";

export interface HealthResponseWithEnvelope {
  data: ServiceHealth;
  requestId: string;
  timestamp: string;
  message: string;
}

export async function fetchServiceHealth(): Promise<HealthResponseWithEnvelope> {
  const response = await apiClient.get("/health");
  const parsed = createApiResponseSchema(serviceHealthSchema).parse(response.data);
  return {
    data: parsed.data,
    requestId: parsed.requestId,
    timestamp: parsed.timestamp,
    message: parsed.message
  };
}

export async function fetchDbDiagnostics(): Promise<DbDiagnostics> {
  const response = await apiClient.get("/health/db");
  const parsed = createApiResponseSchema(dbDiagnosticsSchema).parse(response.data);
  return parsed.data;
}

export async function fetchPlatformMetadata(category?: string): Promise<PlatformMetadata> {
  const response = await apiClient.get("/system/meta", {
    params: category && category !== "ALL" ? { category } : undefined
  });
  const parsed = createApiResponseSchema(platformMetadataSchema).parse(response.data);
  return parsed.data;
}
