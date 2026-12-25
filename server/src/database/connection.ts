import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../config/logger";

export type DatabaseTopology = "replicaSet" | "standalone" | "unknown";

export interface DatabasePoolStatus {
  maxPoolSize: number;
  minPoolSize: number;
  maxIdleTimeMS: number;
  waitQueueTimeoutMS: number;
  socketTimeoutMS: number;
  totalCreated: number;
  totalClosed: number;
  activeCheckedOut: number;
  availableEstimated: number;
  waitQueueLength: number;
  lastPoolEventAt: string | null;
}

export interface DatabaseStatus {
  state: "disconnected" | "connected" | "connecting" | "disconnecting";
  readyState: number;
  databaseName: string | null;
  host: string | null;
  topology: DatabaseTopology;
  replicaSetName: string | null;
  transactionsSupported: boolean;
  pool: DatabasePoolStatus;
}

const observedPoolClients = new WeakSet<object>();
const poolTelemetry = {
  totalCreated: 0,
  totalClosed: 0,
  activeCheckedOut: 0,
  waitQueueLength: 0,
  lastPoolEventAt: null as string | null
};

function attachPoolTelemetryListeners() {
  try {
    const client = mongoose.connection.getClient() as unknown as {
      on?: (event: string, listener: () => void) => void;
    };
    if (!client || typeof client.on !== "function" || observedPoolClients.has(client)) {
      return;
    }
    observedPoolClients.add(client);
    const touch = () => {
      poolTelemetry.lastPoolEventAt = new Date().toISOString();
    };
    client.on("connectionCreated", () => {
      poolTelemetry.totalCreated += 1;
      touch();
    });
    client.on("connectionClosed", () => {
      poolTelemetry.totalClosed += 1;
      touch();
    });
    client.on("connectionCheckedOut", () => {
      poolTelemetry.activeCheckedOut += 1;
      touch();
    });
    client.on("connectionCheckedIn", () => {
      poolTelemetry.activeCheckedOut = Math.max(0, poolTelemetry.activeCheckedOut - 1);
      touch();
    });
    client.on("connectionCheckOutStarted", () => {
      poolTelemetry.waitQueueLength += 1;
      touch();
    });
    client.on("connectionCheckOutSucceeded", () => {
      poolTelemetry.waitQueueLength = Math.max(0, poolTelemetry.waitQueueLength - 1);
      touch();
    });
    client.on("connectionCheckOutFailed", () => {
      poolTelemetry.waitQueueLength = Math.max(0, poolTelemetry.waitQueueLength - 1);
      touch();
    });
  } catch {
    // Client is only available once Mongoose initiates a connection.
  }
}

export function getPoolStatus(): DatabasePoolStatus {
  const openConnections = Math.max(0, poolTelemetry.totalCreated - poolTelemetry.totalClosed);
  return {
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: env.MONGODB_MIN_POOL_SIZE,
    maxIdleTimeMS: env.MONGODB_MAX_IDLE_TIME_MS,
    waitQueueTimeoutMS: env.MONGODB_WAIT_QUEUE_TIMEOUT_MS,
    socketTimeoutMS: env.MONGODB_SOCKET_TIMEOUT_MS,
    totalCreated: poolTelemetry.totalCreated,
    totalClosed: poolTelemetry.totalClosed,
    activeCheckedOut: poolTelemetry.activeCheckedOut,
    availableEstimated: Math.max(0, openConnections - poolTelemetry.activeCheckedOut),
    waitQueueLength: poolTelemetry.waitQueueLength,
    lastPoolEventAt: poolTelemetry.lastPoolEventAt
  };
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

  // strictQuery strips unknown filter paths; HTTP-layer inputSecurityMiddleware blocks all $-operators from clients
  // so trusted server queries ($in, $ne, $lte, $gte) execute cleanly without Mongoose sanitizeFilter false positives.
  mongoose.set("strictQuery", true);

  const effectiveMinPoolSize = Math.min(env.MONGODB_MIN_POOL_SIZE, env.MONGODB_MAX_POOL_SIZE);
  const conn = await mongoose.connect(uri, {
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: effectiveMinPoolSize,
    maxIdleTimeMS: env.MONGODB_MAX_IDLE_TIME_MS,
    waitQueueTimeoutMS: env.MONGODB_WAIT_QUEUE_TIMEOUT_MS,
    socketTimeoutMS: env.MONGODB_SOCKET_TIMEOUT_MS,
    connectTimeoutMS: env.MONGODB_CONNECT_TIMEOUT_MS,
    serverSelectionTimeoutMS: env.MONGODB_SERVER_SELECTION_TIMEOUT_MS
  });
  attachPoolTelemetryListeners();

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
    host: conn.connection.host,
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: effectiveMinPoolSize
  });

  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }
  poolTelemetry.totalCreated = 0;
  poolTelemetry.totalClosed = 0;
  poolTelemetry.activeCheckedOut = 0;
  poolTelemetry.waitQueueLength = 0;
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
    transactionsSupported: topology === "replicaSet",
    pool: getPoolStatus()
  };
}

export async function getIndexHealthSummary(): Promise<{
  modelsRegistered: number;
  collectionsWithIndexes: number;
  totalIndexes: number;
}> {
  const modelsRegistered = Object.keys(mongoose.models).length;
  const conn = mongoose.connection;
  if (conn.readyState !== 1 || !conn.db) {
    return { modelsRegistered, collectionsWithIndexes: 0, totalIndexes: 0 };
  }

  const collections = await conn.db.listCollections().toArray();
  let totalIndexes = 0;
  let collectionsWithIndexes = 0;
  for (const coll of collections) {
    try {
      const idxs = await conn.db.collection(coll.name).indexes();
      if (idxs.length > 0) {
        collectionsWithIndexes += 1;
        totalIndexes += idxs.length;
      }
    } catch {
      // Ignore transient collections during teardown.
    }
  }
  return { modelsRegistered, collectionsWithIndexes, totalIndexes };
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
