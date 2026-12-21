import { env } from "../../config/env";
import { getDatabaseStatus, pingDatabase } from "../../database/connection";

export interface ServiceHealthSnapshot {
  status: "healthy" | "degraded";
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  nodeVersion: string;
  memoryUsageMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  database?: Awaited<ReturnType<typeof getDatabaseStatus>>;
}

export async function getHealthSnapshot(includeDetails = true): Promise<ServiceHealthSnapshot> {
  const dbStatus = await getDatabaseStatus();
  const mem = process.memoryUsage();
  const toMb = (bytes: number): number => Number((bytes / (1024 * 1024)).toFixed(2));

  return {
    status: dbStatus.state === "connected" ? "healthy" : "degraded",
    service: "upayog-platform-api",
    version: "1.0.0",
    environment: env.NODE_ENV,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    nodeVersion: process.version,
    memoryUsageMb: {
      rss: toMb(mem.rss),
      heapUsed: toMb(mem.heapUsed),
      heapTotal: toMb(mem.heapTotal)
    },
    ...(includeDetails ? { database: dbStatus } : {})
  };
}

export async function getDatabaseDiagnostics() {
  return pingDatabase();
}
