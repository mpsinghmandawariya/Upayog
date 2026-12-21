import { emitBusinessEvent } from "../../config/socket";
import { GoldLoanModel } from "../goldLoans/goldLoan.model";
import { getLowStockAlerts } from "../inventory/inventory.service";
import { NotificationModel } from "./notification.model";
import { RentScheduleModel } from "../rental/rental.model";

export async function scanBusinessReminders(businessId: string) {
  const now = new Date();
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [lowStockItems, dueSchedules, dueLoans] = await Promise.all([
    getLowStockAlerts(businessId),
    RentScheduleModel.find({
      businessId,
      status: { $in: ["PENDING", "PARTIAL", "OVERDUE"] },
      dueDate: { $lte: next7Days }
    }).limit(20),
    GoldLoanModel.find({
      businessId,
      status: { $in: ["ACTIVE", "OVERDUE"] },
      dueDate: { $lte: next7Days }
    }).limit(20)
  ]);

  const created = [];

  if (lowStockItems.length > 0) {
    const notif = await NotificationModel.create({
      businessId,
      type: "LOW_STOCK",
      title: `${lowStockItems.length} Low-Stock Alert(s)`,
      message: `Products below minimum threshold: ${lowStockItems
        .slice(0, 3)
        .map((i) => i.name)
        .join(", ")}`,
      channel: "IN_APP",
      deliveryStatus: "DELIVERED_IN_APP",
      metadata: { count: lowStockItems.length }
    });
    created.push(notif);
    emitBusinessEvent(businessId, "notification:new", notif);
  }

  for (const sched of dueSchedules) {
    const notif = await NotificationModel.create({
      businessId,
      type: "RENT_DUE",
      title: `Rent Due (${sched.periodLabel})`,
      message: `Rent schedule for ${sched.periodLabel} due on ${sched.dueDate.toISOString().slice(0, 10)}.`,
      channel: "IN_APP",
      deliveryStatus: "DELIVERED_IN_APP",
      metadata: { scheduleId: sched._id.toString() }
    });
    created.push(notif);
    emitBusinessEvent(businessId, "notification:new", notif);
  }

  for (const loan of dueLoans) {
    const notif = await NotificationModel.create({
      businessId,
      type: "GOLD_LOAN_DUE",
      title: `Gold Loan Repayment Due (${loan.loanNumber})`,
      message: `Loan ${loan.loanNumber} (${loan.customerKyc.fullName}) due on ${loan.dueDate.toISOString().slice(0, 10)}.`,
      channel: "IN_APP",
      deliveryStatus: "DELIVERED_IN_APP",
      metadata: { loanId: loan._id.toString() }
    });
    created.push(notif);
    emitBusinessEvent(businessId, "notification:new", notif);
  }

  return {
    generatedCount: created.length,
    notifications: created
  };
}
