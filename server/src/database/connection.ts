import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../config/logger";

export type DatabaseTopology = "replicaSet" | "standalone" | "unknown";

export interface DatabaseStatus {
  state: "disconnected" | "connected" | "connecting" | "disconnecting";
  readyState: number;
  databaseName: string | null;
  host: string | null;
  topology: DatabaseTopology;
  replicaSetName: string | null;
  transactionsSupported: boolean;
}

const STATE_LABELS: Record<number, DatabaseStatus["state"]> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting"
};

export async function connectDatabase(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  mongoose.set("strictQuery", true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000
  });

  if (conn.connection.db) {
    try {
      const indexes = await conn.connection.db.collection("payments").indexes();
      const legacySparseIdempotency = indexes.find(
        (idx) => idx.name === "businessId_1_idempotencyKey_1" && idx.sparse === true
      );
      if (legacySparseIdempotency) {
        await conn.connection.db.collection("payments").dropIndex("businessId_1_idempotencyKey_1");
        if (mongoose.models.Payment) {
          await mongoose.models.Payment.syncIndexes();
        }
        logger.info("Reconciled legacy sparse payment idempotency index to partial filter index");
      }
    } catch {
      // Fresh databases may not have a payments collection created yet.
    }
  }

  logger.info("Connected to MongoDB", {
    database: conn.connection.name,
    host: conn.connection.host
  });

  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }
  await mongoose.disconnect();
  logger.info("Disconnected from MongoDB");
}

export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  const conn = mongoose.connection;
  const state = STATE_LABELS[conn.readyState] ?? "disconnected";

  let topology: DatabaseTopology = "unknown";
  let replicaSetName: string | null = null;

  if (conn.readyState === 1 && conn.db) {
    try {
      const helloResult = await conn.db.admin().command({ hello: 1 });
      if (typeof helloResult.setName === "string" && helloResult.setName.length > 0) {
        topology = "replicaSet";
        replicaSetName = helloResult.setName;
      } else {
        topology = "standalone";
      }
    } catch {
      topology = "unknown";
    }
  }

  return {
    state,
    readyState: conn.readyState,
    databaseName: conn.readyState === 1 ? conn.name : null,
    host: conn.readyState === 1 ? conn.host : null,
    topology,
    replicaSetName,
    transactionsSupported: topology === "replicaSet"
  };
}

export async function pingDatabase(): Promise<{
  ok: boolean;
  latencyMs: number;
  serverVersion: string | null;
  status: DatabaseStatus;
}> {
  const conn = mongoose.connection;
  const status = await getDatabaseStatus();

  if (conn.readyState !== 1 || !conn.db) {
    return {
      ok: false,
      latencyMs: -1,
      serverVersion: null,
      status
    };
  }

  const startedAt = performance.now();
  await conn.db.admin().ping();
  const latencyMs = Number((performance.now() - startedAt).toFixed(2));

  let serverVersion: string | null = null;
  try {
    const buildInfo = await conn.db.admin().command({ buildInfo: 1 });
    if (typeof buildInfo.version === "string") {
      serverVersion = buildInfo.version;
    }
  } catch {
    serverVersion = null;
  }

  return {
    ok: true,
    latencyMs,
    serverVersion,
    status
  };
}
