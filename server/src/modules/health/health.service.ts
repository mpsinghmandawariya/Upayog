import fs from "fs/promises";
import path from "path";
import { env } from "../../config/env";
import {
  getDatabaseStatus,
  getIndexHealthSummary,
  pingDatabase
} from "../../database/connection";
import { ConfigurableStorageAdapter } from "../../integrations/providers";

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
  cdn: {
    enabled: boolean;
    baseUrl: string | null;
    cachePolicy: string;
  };
  database?: Awaited<ReturnType<typeof getDatabaseStatus>>;
}

export interface LivenessSnapshot {
  alive: boolean;
  service: string;
  pid: number;
  uptimeSeconds: number;
  eventLoopLagMs: number;
  memoryUsageMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
}

export interface ReadinessSnapshot {
  ready: boolean;
  service: string;
  checks: {
    database: {
      ok: boolean;
      latencyMs: number;
      topology: string;
      pool: Awaited<ReturnType<typeof getDatabaseStatus>>["pool"];
    };
    storage: {
      ok: boolean;
      provider: string;
      uploadsDirWritable: boolean;
    };
    cdn: {
      enabled: boolean;
      baseUrl: string | null;
    };
  };
}

function getMemoryStatsMb() {
  const mem = process.memoryUsage();
  const toMb = (bytes: number): number => Number((bytes / (1024 * 1024)).toFixed(2));
  return {
    rss: toMb(mem.rss),
    heapUsed: toMb(mem.heapUsed),
    heapTotal: toMb(mem.heapTotal)
  };
}

async function checkUploadsWritable(): Promise<boolean> {
  try {
    const uploadsDir = path.resolve(process.cwd(), "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.access(uploadsDir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export async function getHealthSnapshot(includeDetails = true): Promise<ServiceHealthSnapshot> {
  const dbStatus = await getDatabaseStatus();

  return {
    status: dbStatus.state === "connected" ? "healthy" : "degraded",
    service: "upayog-platform-api",
    version: "1.0.0",
    environment: env.NODE_ENV,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    nodeVersion: process.version,
    memoryUsageMb: getMemoryStatsMb(),
    cdn: {
      enabled: Boolean(env.CDN_BASE_URL),
      baseUrl: env.CDN_BASE_URL || null,
      cachePolicy: "public, max-age=31536000, immutable"
    },
    ...(includeDetails ? { database: dbStatus } : {})
  };
}

export async function getLivenessSnapshot(): Promise<LivenessSnapshot> {
  const startedAt = performance.now();
  await new Promise<void>((resolve) => setImmediate(resolve));
  const eventLoopLagMs = Number((performance.now() - startedAt).toFixed(2));

  return {
    alive: true,
    service: "upayog-platform-api",
    pid: process.pid,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    eventLoopLagMs,
    memoryUsageMb: getMemoryStatsMb()
  };
}

export async function getReadinessSnapshot(): Promise<ReadinessSnapshot> {
  const storageAdapter = new ConfigurableStorageAdapter();
  const storageReadiness = storageAdapter.getReadiness();
  const [dbPing, uploadsWritable] = await Promise.all([
    pingDatabase(),
    storageReadiness.provider === "AWS_S3" ? Promise.resolve(true) : checkUploadsWritable()
  ]);

  return {
    ready: dbPing.ok && uploadsWritable,
    service: "upayog-platform-api",
    checks: {
      database: {
        ok: dbPing.ok,
        latencyMs: dbPing.latencyMs,
        topology: dbPing.status.topology,
        pool: dbPing.status.pool
      },
      storage: {
        ok: uploadsWritable,
        provider: storageReadiness.provider,
        uploadsDirWritable: uploadsWritable
      },
      cdn: {
        enabled: Boolean(env.CDN_BASE_URL),
        baseUrl: env.CDN_BASE_URL || null
      }
    }
  };
}

export async function getDatabaseDiagnostics() {
  const [ping, indexes] = await Promise.all([pingDatabase(), getIndexHealthSummary()]);
  return {
    ...ping,
    indexes
  };
}
