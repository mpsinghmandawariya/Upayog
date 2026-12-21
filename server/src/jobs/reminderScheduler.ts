import { logger } from "../config/logger";
import { BusinessModel } from "../modules/businesses/business.model";
import { scanBusinessReminders } from "../modules/notifications/notifications.service";

let timerHandle: NodeJS.Timeout | null = null;

export function startReminderJobScheduler(intervalMs = 15 * 60 * 1000): void {
  if (timerHandle) return;

  timerHandle = setInterval(() => {
    void runScheduledReminderSweep();
  }, intervalMs);
  timerHandle.unref();

  logger.info("Scheduled reminder sweep initialized", { intervalMs });
}

export function stopReminderJobScheduler(): void {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

export async function runScheduledReminderSweep(): Promise<void> {
  try {
    const businesses = await BusinessModel.find({
      isDeleted: false,
      status: "ACTIVE"
    }).select("_id");

    for (const biz of businesses) {
      await scanBusinessReminders(biz._id.toString());
    }
  } catch (err) {
    logger.warn("Scheduled reminder sweep encountered an error", {
      error: err instanceof Error ? err.message : "Unknown error"
    });
  }
}
