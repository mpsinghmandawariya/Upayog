import { Request, Response, Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { sendSuccess } from "../../utils/apiResponse";
import { NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { NotificationModel } from "./notification.model";
import { scanBusinessReminders } from "./notifications.service";

const notificationsRouter = Router();
notificationsRouter.use(requireAuth, requireTenant);

notificationsRouter.get(
  "/",
  requirePermission("notifications:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const [notifications, unreadCount] = await Promise.all([
      NotificationModel.find({ businessId: req.tenant!.businessId })
        .sort({ createdAt: -1 })
        .limit(50),
      NotificationModel.countDocuments({
        businessId: req.tenant!.businessId,
        isRead: false
      })
    ]);

    return sendSuccess(res, 200, "Notifications retrieved", { notifications, unreadCount });
  })
);

notificationsRouter.post(
  "/scan-reminders",
  requirePermission("notifications:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await scanBusinessReminders(req.tenant!.businessId);
    return sendSuccess(res, 200, "Reminder scan completed", result);
  })
);

notificationsRouter.post(
  "/read-all",
  requirePermission("notifications:read"),
  asyncHandler(async (req: Request, res: Response) => {
    await NotificationModel.updateMany(
      { businessId: req.tenant!.businessId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return sendSuccess(res, 200, "All notifications marked read", { updated: true });
  })
);

notificationsRouter.post(
  "/:notificationId/read",
  requirePermission("notifications:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const notif = await NotificationModel.findOneAndUpdate(
      { _id: req.params.notificationId, businessId: req.tenant!.businessId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notif) throw new NotFoundError("Notification not found");
    return sendSuccess(res, 200, "Notification marked read", { notification: notif });
  })
);

export { notificationsRouter };
