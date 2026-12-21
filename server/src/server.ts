import http from "http";
import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { initSocketServer } from "./config/socket";
import { connectDatabase, disconnectDatabase } from "./database/connection";
import { startReminderJobScheduler, stopReminderJobScheduler } from "./jobs/reminderScheduler";

async function bootstrap(): Promise<void> {
  try {
    await connectDatabase(env.MONGODB_URI);

    const app = createApp();
    const server = http.createServer(app);
    initSocketServer(server);
    startReminderJobScheduler();

    server.listen(env.PORT, () => {
      logger.info("Server listening", {
        port: env.PORT,
        environment: env.NODE_ENV,
        apiPrefix: env.API_PREFIX
      });
    });

    const shutdown = async (signal: string): Promise<void> => {
      logger.info("Graceful shutdown initiated", { signal });
      stopReminderJobScheduler();
      server.close(async () => {
        await disconnectDatabase();
        logger.info("HTTP server and database closed cleanly");
        process.exit(0);
      });

      setTimeout(() => {
        logger.error("Forced shutdown after timeout");
        process.exit(1);
      }, 10000).unref();
    };

    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });
    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });
  } catch (error) {
    logger.error("Failed to start server", {
      error: error instanceof Error ? error.message : "Unknown startup failure"
    });
    process.exit(1);
  }
}

void bootstrap();
