import ExcelJS from "exceljs";
import { Request, Response, Router } from "express";
import { Types } from "mongoose";
import PDFDocument from "pdfkit";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { getAccountingStatements } from "../accounting/accounting.service";
import { ExpenseModel } from "../accounting/expenseAndTax.model";
import { CustomerModel } from "../customers/customer.model";
import { GoldLoanModel } from "../goldLoans/goldLoan.model";
import { getInventoryValuation, getLowStockAlerts } from "../inventory/inventory.service";
import { JewelleryItemModel } from "../jewellery/jewellery.model";
import { PaymentModel } from "../payments/payment.model";
import { PurchaseModel } from "../purchases/purchase.model";
import { RentalAssetModel, RentPaymentModel, RentScheduleModel } from "../rental/rental.model";
import { SaleModel } from "../sales/sale.model";
import { SupplierModel } from "../suppliers/supplier.model";

function resolveDateRange(range?: string, fromStr?: string, toStr?: string): { from?: Date; to?: Date } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  if (range === "today") return { from: startOfDay(now), to: endOfDay(now) };
  if (range === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { from: startOfDay(y), to: endOfDay(y) };
  }
  if (range === "week") {
    const w = new Date(now);
    w.setDate(w.getDate() - 7);
    return { from: startOfDay(w), to: endOfDay(now) };
  }
  if (range === "month") {
    return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfDay(now) };
  }
  if (range === "year") {
    return { from: new Date(now.getFullYear(), 0, 1), to: endOfDay(now) };
  }
  if (fromStr || toStr) {
    return {
      from: fromStr ? new Date(fromStr) : undefined,
      to: toStr ? new Date(toStr) : undefined
    };
  }
  return {};
}

const reportsRouter = Router();
reportsRouter.use(requireAuth, requireTenant);

reportsRouter.get(
  "/dashboard",
  requirePermission("reports:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const businessId = req.tenant!.businessId;
    const bizObjId = new Types.ObjectId(businessId);
    const { from, to } = resolveDateRange(
      req.query.range ? String(req.query.range) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const dateCond: Record<string, Date> = {};
    if (from) dateCond.$gte = from;
    if (to) dateCond.$lte = to;
    const hasDateCond = Object.keys(dateCond).length > 0;

    const saleMatch: Record<string, unknown> = {
      businessId: bizObjId,
      status: { $ne: "CANCELLED" },
      ...(hasDateCond ? { invoiceDate: dateCond } : {})
    };
    const purchaseMatch: Record<string, unknown> = {
      businessId: bizObjId,
      ...(hasDateCond ? { purchaseDate: dateCond } : {})
    };

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      salesAgg,
      todaySalesAgg,
      purchaseAgg,
      expenseAgg,
      customerAgg,
      supplierAgg,
      dailyTrend,
      paymentBreakdown,
      employeePerf,
      inventoryValuation,
      lowStockItems,
      accounting,
      activeGoldLoans,
      rentalAssets,
      rentPayments,
      rentSchedules,
      jewelleryItems
    ] = await Promise.all([
      SaleModel.aggregate([
        { $match: saleMatch },
        { $group: { _id: null, totalSalesPaise: { $sum: "$grandTotalPaise" }, count: { $sum: 1 } } }
      ]),
      SaleModel.aggregate([
        { $match: { businessId: bizObjId, status: { $ne: "CANCELLED" }, invoiceDate: { $gte: todayStart } } },
        { $group: { _id: null, todaySalesPaise: { $sum: "$grandTotalPaise" }, count: { $sum: 1 } } }
      ]),
      PurchaseModel.aggregate([
        { $match: purchaseMatch },
        { $group: { _id: null, totalPurchasesPaise: { $sum: "$grandTotalPaise" }, count: { $sum: 1 } } }
      ]),
      ExpenseModel.aggregate([
        {
          $match: {
            businessId: bizObjId,
            ...(hasDateCond ? { expenseDate: dateCond } : {})
          }
        },
        { $group: { _id: null, totalExpensesPaise: { $sum: "$amountPaise" } } }
      ]),
      CustomerModel.aggregate([
        { $match: { businessId: bizObjId, isDeleted: false } },
        { $group: { _id: null, totalOutstandingPaise: { $sum: "$outstandingPaise" }, count: { $sum: 1 } } }
      ]),
      SupplierModel.aggregate([
        { $match: { businessId: bizObjId, isDeleted: false } },
        { $group: { _id: null, totalOutstandingPaise: { $sum: "$outstandingPaise" }, count: { $sum: 1 } } }
      ]),
      SaleModel.aggregate([
        { $match: saleMatch },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$invoiceDate" } },
            salesPaise: { $sum: "$grandTotalPaise" },
            invoices: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $limit: 30 }
      ]),
      PaymentModel.aggregate([
        { $match: { businessId: bizObjId, status: "CAPTURED" } },
        { $group: { _id: "$paymentMode", amountPaise: { $sum: "$amountPaise" }, count: { $sum: 1 } } }
      ]),
      SaleModel.aggregate([
        { $match: saleMatch },
        {
          $group: {
            _id: "$salespersonUserId",
            totalSalesPaise: { $sum: "$grandTotalPaise" },
            invoiceCount: { $sum: 1 }
          }
        }
      ]),
      getInventoryValuation(businessId),
      getLowStockAlerts(businessId),
      getAccountingStatements(businessId, { from, to }),
      GoldLoanModel.find({ businessId, status: { $in: ["ACTIVE", "OVERDUE"] } }),
      RentalAssetModel.find({ businessId, isDeleted: false }),
      RentPaymentModel.find({ businessId }),
      RentScheduleModel.find({ businessId, status: { $ne: "PAID" } }),
      JewelleryItemModel.find({ businessId, isDeleted: false, isSold: false })
    ]);

    const totalSalesPaise = Number(salesAgg[0]?.totalSalesPaise ?? 0);
    const todaySalesPaise = Number(todaySalesAgg[0]?.todaySalesPaise ?? 0);
    const totalPurchasesPaise = Number(purchaseAgg[0]?.totalPurchasesPaise ?? 0);
    const totalExpensesPaise = Number(expenseAgg[0]?.totalExpensesPaise ?? 0);
    const customerOutstandingPaise = Number(customerAgg[0]?.totalOutstandingPaise ?? 0);
    const supplierOutstandingPaise = Number(supplierAgg[0]?.totalOutstandingPaise ?? 0);

    const goldLoanOutstandingPaise = activeGoldLoans.reduce(
      (sum, l) => sum + l.outstandingPrincipalPaise,
      0
    );
    const rentalIncomePaise = rentPayments.reduce((sum, p) => sum + p.amountPaise, 0);
    const rentalPendingPaise = rentSchedules.reduce(
      (sum, s) => sum + (s.rentAmountPaise + s.lateFeePaise - s.paidPaise),
      0
    );

    return sendSuccess(res, 200, "Dashboard analytics retrieved", {
      kpis: {
        totalSalesPaise,
        salesCount: Number(salesAgg[0]?.count ?? 0),
        todaySalesPaise,
        totalPurchasesPaise,
        purchasesCount: Number(purchaseAgg[0]?.count ?? 0),
        totalExpensesPaise,
        ledgerNetProfitPaise: accounting.profitAndLoss.netProfitPaise,
        inventoryCostValuePaise: inventoryValuation.totalCostPaise,
        inventoryRetailValuePaise: inventoryValuation.totalRetailValuePaise,
        lowStockCount: lowStockItems.length,
        customerOutstandingPaise,
        supplierOutstandingPaise,
        goldLoanOutstandingPaise,
        activeGoldLoansCount: activeGoldLoans.length,
        rentalAssetsCount: rentalAssets.length,
        rentalIncomePaise,
        rentalPendingPaise,
        unsoldJewelleryCount: jewelleryItems.length
      },
      charts: {
        dailySalesTrend: dailyTrend.map((d) => ({
          date: d._id,
          salesPaise: Number(d.salesPaise),
          invoices: Number(d.invoices)
        })),
        paymentMethods: paymentBreakdown.map((p) => ({
          mode: String(p._id),
          amountPaise: Number(p.amountPaise),
          count: Number(p.count)
        })),
        employeePerformance: employeePerf.map((e) => ({
          salespersonUserId: String(e._id),
          totalSalesPaise: Number(e.totalSalesPaise),
          invoiceCount: Number(e.invoiceCount)
        }))
      }
    });
  })
);

reportsRouter.get(
  "/export",
  requirePermission("reports:export"),
  asyncHandler(async (req: Request, res: Response) => {
    const format = String(req.query.format ?? "csv").toLowerCase();
    const sales = await SaleModel.find({ businessId: req.tenant!.businessId })
      .sort({ invoiceDate: -1 })
      .limit(500);

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Sales Report");
      sheet.columns = [
        { header: "Invoice #", key: "invoiceNumber", width: 18 },
        { header: "Date", key: "date", width: 14 },
        { header: "Customer", key: "customer", width: 24 },
        { header: "Taxable (INR)", key: "taxable", width: 14 },
        { header: "Tax (INR)", key: "tax", width: 12 },
        { header: "Total (INR)", key: "total", width: 14 },
        { header: "Paid (INR)", key: "paid", width: 14 },
        { header: "Status", key: "status", width: 12 }
      ];
      for (const s of sales) {
        sheet.addRow({
          invoiceNumber: s.invoiceNumber,
          date: s.invoiceDate.toISOString().slice(0, 10),
          customer: s.customerSnapshot.name,
          taxable: (s.taxablePaise / 100).toFixed(2),
          tax: (s.totalTaxPaise / 100).toFixed(2),
          total: (s.grandTotalPaise / 100).toFixed(2),
          paid: (s.paidPaise / 100).toFixed(2),
          status: s.status
        });
      }
      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", 'attachment; filename="upayog-sales-report.xlsx"');
      return res.status(200).send(Buffer.from(buffer));
    }

    if (format === "pdf") {
      const buffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: "A4" });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        doc.fontSize(16).text(`Upayog Sales Report — ${req.tenant!.businessName}`);
        doc.moveDown(0.8);
        for (const s of sales.slice(0, 40)) {
          doc
            .fontSize(9)
            .text(
              `${s.invoiceNumber} | ${s.invoiceDate.toISOString().slice(0, 10)} | ${s.customerSnapshot.name} | Total: INR ${(s.grandTotalPaise / 100).toFixed(2)} | ${s.status}`
            );
        }
        doc.end();
      });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", 'attachment; filename="upayog-sales-report.pdf"');
      return res.status(200).send(buffer);
    }

    const header = "InvoiceNumber,Date,Customer,TaxableINR,TaxINR,GrandTotalINR,PaidINR,Status";
    const lines = sales.map((s) =>
      [
        s.invoiceNumber,
        s.invoiceDate.toISOString().slice(0, 10),
        `"${s.customerSnapshot.name.replace(/"/g, '""')}"`,
        (s.taxablePaise / 100).toFixed(2),
        (s.totalTaxPaise / 100).toFixed(2),
        (s.grandTotalPaise / 100).toFixed(2),
        (s.paidPaise / 100).toFixed(2),
        s.status
      ].join(",")
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="upayog-sales-report.csv"');
    return res.status(200).send([header, ...lines].join("\n"));
  })
);

export { reportsRouter };
