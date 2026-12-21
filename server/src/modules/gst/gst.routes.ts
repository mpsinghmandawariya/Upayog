import ExcelJS from "exceljs";
import { Request, Response, Router } from "express";
import { Types } from "mongoose";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { sendSuccess } from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { TaxRecordModel } from "../accounting/expenseAndTax.model";
import { SaleModel } from "../sales/sale.model";

const gstRouter = Router();
gstRouter.use(requireAuth, requireTenant);

async function computeGstSummary(businessId: string, from?: Date, to?: Date) {
  const match: Record<string, unknown> = { businessId: new Types.ObjectId(businessId) };
  if (from || to) {
    const df: Record<string, Date> = {};
    if (from) df.$gte = from;
    if (to) df.$lte = to;
    match.documentDate = df;
  }

  const grouped = await TaxRecordModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$taxDirection",
        taxablePaise: { $sum: "$taxablePaise" },
        cgstPaise: { $sum: "$cgstPaise" },
        sgstPaise: { $sum: "$sgstPaise" },
        igstPaise: { $sum: "$igstPaise" },
        totalTaxPaise: { $sum: "$totalTaxPaise" },
        documentCount: { $sum: 1 }
      }
    }
  ]);

  const empty = {
    taxablePaise: 0,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: 0,
    totalTaxPaise: 0,
    documentCount: 0
  };
  const output = grouped.find((g) => g._id === "OUTPUT") ?? empty;
  const input = grouped.find((g) => g._id === "INPUT") ?? empty;

  const hsnSummary = await SaleModel.aggregate([
    {
      $match: {
        businessId: new Types.ObjectId(businessId),
        status: { $ne: "CANCELLED" },
        isGstInvoice: true
      }
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: { hsnCode: { $ifNull: ["$items.hsnCode", "UNSPECIFIED"] }, gstRateBps: "$items.gstRateBps" },
        totalQuantityMilli: { $sum: "$items.quantityMilli" },
        taxablePaise: { $sum: "$items.taxablePaise" },
        cgstPaise: { $sum: "$items.cgstPaise" },
        sgstPaise: { $sum: "$items.sgstPaise" },
        igstPaise: { $sum: "$items.igstPaise" }
      }
    },
    { $sort: { "_id.hsnCode": 1 } }
  ]);

  return {
    outputTax: output,
    inputTaxCredit: input,
    netTaxPayablePaise: Number(output.totalTaxPaise) - Number(input.totalTaxPaise),
    hsnSummary,
    filingProviderStatus: {
      authorizedGspConfigured: false,
      note: "Prepared GST summary and return export data. Live GSTN/e-Invoice API filing requires an authorized GSP provider configuration."
    }
  };
}

gstRouter.get(
  "/summary",
  requirePermission("gst:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const summary = await computeGstSummary(req.tenant!.businessId, from, to);
    return sendSuccess(res, 200, "GST summary generated", summary);
  })
);

gstRouter.get(
  "/records",
  requirePermission("gst:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const records = await TaxRecordModel.find({ businessId: req.tenant!.businessId })
      .sort({ documentDate: -1 })
      .limit(200);
    return sendSuccess(res, 200, "Tax records retrieved", { records });
  })
);

gstRouter.get(
  "/export",
  requirePermission("gst:export"),
  asyncHandler(async (req: Request, res: Response) => {
    const format = String(req.query.format ?? "csv").toLowerCase();
    const records = await TaxRecordModel.find({ businessId: req.tenant!.businessId })
      .sort({ documentDate: -1 })
      .limit(1000);

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("GST Tax Records");
      sheet.columns = [
        { header: "Date", key: "date", width: 16 },
        { header: "Direction", key: "direction", width: 12 },
        { header: "Source Type", key: "sourceType", width: 14 },
        { header: "Document #", key: "documentNumber", width: 20 },
        { header: "Party GSTIN", key: "partyGstin", width: 20 },
        { header: "Taxable (INR)", key: "taxable", width: 15 },
        { header: "CGST (INR)", key: "cgst", width: 12 },
        { header: "SGST (INR)", key: "sgst", width: 12 },
        { header: "IGST (INR)", key: "igst", width: 12 },
        { header: "Total Tax (INR)", key: "totalTax", width: 15 }
      ];

      for (const r of records) {
        sheet.addRow({
          date: new Date(r.documentDate).toISOString().slice(0, 10),
          direction: r.taxDirection,
          sourceType: r.sourceType,
          documentNumber: r.documentNumber,
          partyGstin: r.partyGstin ?? "",
          taxable: (r.taxablePaise / 100).toFixed(2),
          cgst: (r.cgstPaise / 100).toFixed(2),
          sgst: (r.sgstPaise / 100).toFixed(2),
          igst: (r.igstPaise / 100).toFixed(2),
          totalTax: (r.totalTaxPaise / 100).toFixed(2)
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", 'attachment; filename="upayog-gst-report.xlsx"');
      return res.status(200).send(Buffer.from(buffer));
    }

    const header =
      "Date,Direction,SourceType,DocumentNumber,PartyGSTIN,TaxableINR,CGST_INR,SGST_INR,IGST_INR,TotalTaxINR";
    const rows = records.map((r) =>
      [
        new Date(r.documentDate).toISOString().slice(0, 10),
        r.taxDirection,
        r.sourceType,
        r.documentNumber,
        r.partyGstin ?? "",
        (r.taxablePaise / 100).toFixed(2),
        (r.cgstPaise / 100).toFixed(2),
        (r.sgstPaise / 100).toFixed(2),
        (r.igstPaise / 100).toFixed(2),
        (r.totalTaxPaise / 100).toFixed(2)
      ].join(",")
    );
    const csv = [header, ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="upayog-gst-report.csv"');
    return res.status(200).send(csv);
  })
);

export { gstRouter };
