import mongoose, { ClientSession } from "mongoose";
import { logger } from "../config/logger";
import { getDatabaseStatus } from "../database/connection";

let warnedStandalone = false;

/**
 * Runs a database operation inside a MongoDB ACID transaction when connected
 * to a replica-set deployment (MongoDB Atlas or Docker rs0).
 * Falls back to non-transactional execution on local standalone servers with
 * a one-time warning so local developer workflows remain testable.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const status = await getDatabaseStatus();

  if (!status.transactionsSupported) {
    if (!warnedStandalone) {
      warnedStandalone = true;
      logger.warn(
        "MongoDB is running in standalone mode; executing without multi-document transaction session. Configure a replica set for ACID transaction isolation."
      );
    }
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result as T;
  } finally {
    await session.endSession();
  }
}
