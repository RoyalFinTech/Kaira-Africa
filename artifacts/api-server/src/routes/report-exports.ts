import { Router, type IRouter } from "express";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";
import { db, reportExportEvents, reports, reportSnapshots } from "@workspace/db";
import { hasReportPermission } from "../lib/report-access";
import { createPdfReport, createXlsxReport, type ReportExport } from "../lib/report-export";
const router: IRouter = Router();
const cell = z.union([z.string().max(500), z.number().finite(), z.null()]);
const schema = z.object({
 title:z.string().trim().min(3).max(120), generatedAt:z.string().datetime(),
 filters:z.object({startDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),endDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),timezone:z.string().min(1).max(80),currency:z.string().regex(/^(ALL|[A-Z]{3})$/)}),
 summary:z.array(z.string().max(500)).max(40),
 tables:z.array(z.object({name:z.string().trim().min(1).max(60),columns:z.array(z.string().max(80)).min(1).max(20),rows:z.array(z.array(cell).max(20)).max(5000)})).max(12),
 charts:z.array(z.object({title:z.string().trim().min(1).max(100),type:z.enum(["line","bar","pie"]),labels:z.array(z.string().max(80)).max(500),series:z.array(z.object({name:z.string().max(80),values:z.array(z.number().finite()).max(500)})).min(1).max(8)})).max(12),
 recommendations:z.array(z.string().max(500)).max(40)
}).strict();
function validTimezone(timezone:string){try{new Intl.DateTimeFormat("en",{timeZone:timezone}).format();return true;}catch{return false;}}

/**
 * Snapshot-backed catalogue export. The browser supplies only the report ID and
 * requested format; all report content and provenance come from the immutable
 * business-scoped snapshot stored by the API.
 */
router.post("/reports/:id/export/:format", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const actorUserId = req.user?.id;
  if (!actorUserId) { res.status(401).json({ error: "User session is required." }); return; }
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) { res.status(400).json({ error: "Invalid report ID." }); return; }
  const format = req.params.format;
  if (format !== "pdf" && format !== "xlsx") {
    res.status(400).json({ error: "Format must be pdf or xlsx." }); return;
  }

  const [storedReport] = await db.select().from(reports).where(and(
    eq(reports.id, id.data), eq(reports.businessId, businessId),
  )).limit(1);
  if (!storedReport) { res.status(404).json({ error: "Report not found." }); return; }
  const [snapshot] = await db.select().from(reportSnapshots).where(and(
    eq(reportSnapshots.reportId, id.data), eq(reportSnapshots.businessId, businessId),
  )).limit(1);
  if (!snapshot) { res.status(404).json({ error: "Report snapshot not found." }); return; }
  if (!await hasReportPermission({ businessId, reportId: id.data, userId: actorUserId, role: req.user!.role, permission: "download" })) {
    res.status(403).json({ error: "You do not have permission to download this report." }); return;
  }

  const payload = snapshot.payload as {
    metrics?: Record<string, unknown>;
    tables?: Array<{ name?: unknown; columns?: unknown; rows?: unknown }>;
    privacy?: Record<string, unknown>;
  };
  if (!Array.isArray(payload.tables) || payload.tables.length > 12) {
    res.status(422).json({ error: "Stored report snapshot has no exportable table data." }); return;
  }
  const start = new Date(snapshot.filters.startInclusive);
  const endExclusive = new Date(snapshot.filters.endExclusive);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(endExclusive.getTime()) || start >= endExclusive) {
    res.status(422).json({ error: "Stored report snapshot has invalid date boundaries." }); return;
  }
  const endInclusive = new Date(endExclusive.getTime() - 1);
  const toCell = (value: unknown): string | number | null => {
    if (value === null || typeof value === "string") return typeof value === "string" ? value.slice(0, 500) : null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    return String(value).slice(0, 500);
  };
  const tables = payload.tables.map((table) => {
    if (!Array.isArray(table.columns) || !Array.isArray(table.rows) ||
        table.columns.length < 1 || table.columns.length > 20 || table.rows.length > 5000 ||
        !table.columns.every(column => typeof column === "string")) {
      throw new Error("Stored report snapshot table has an invalid shape.");
    }
    return {
      name: typeof table.name === "string" ? table.name.slice(0, 60) : "Report data",
      columns: table.columns as string[],
      rows: table.rows.map(row => {
        if (!Array.isArray(row) || row.length > 20) throw new Error("Stored report snapshot row has an invalid shape.");
        return row.map(toCell);
      }),
    };
  });
  const report: ReportExport = {
    title: storedReport.name,
    generatedAt: snapshot.createdAt.toISOString(),
    filters: {
      startDate: start.toISOString().slice(0, 10),
      endDate: endInclusive.toISOString().slice(0, 10),
      timezone: snapshot.timezone,
      currency: snapshot.filters.currency ?? "ALL",
    },
    summary: [
      storedReport.description,
      "Snapshot SHA-256: " + snapshot.contentHash,
      "Method: " + snapshot.methodVersion,
      "Source coverage: " + String(snapshot.sourceCoverage.status ?? "unknown"),
      "Source tables: " + (Array.isArray(snapshot.sourceCoverage.sourceTables) ? snapshot.sourceCoverage.sourceTables.join(", ") : "not recorded"),
      ...Object.entries(payload.metrics ?? {}).map(([key, value]) => "Metric — " + key + ": " + String(value)),
      ...(typeof payload.privacy?.minimumCellSize === "number" ? ["Privacy rule: groups smaller than " + payload.privacy.minimumCellSize + " are suppressed."] : []),
    ].slice(0, 40),
    tables,
    charts: [],
    recommendations: [
      "This export reproduces the immutable aggregate snapshot captured at " + snapshot.createdAt.toISOString() + ".",
      "Monetary values remain in source-currency minor units; do not combine unlike currencies.",
    ],
  };
  const output = format === "pdf" ? createPdfReport(report) : createXlsxReport(report);
  const filename = "kaira-africa-" + storedReport.type + "-report-" + id.data + "." + format;
  await db.insert(reportExportEvents).values({
    businessId, actorUserId, reportId: id.data, format, title: report.title,
    filters: {
      startDate: report.filters.startDate, endDate: report.filters.endDate,
      timezone: report.filters.timezone, currency: report.filters.currency,
    },
    action: "generated_and_served",
  });
  res.setHeader("Content-Type", format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="' + filename + '"');
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Report-Snapshot-Hash", snapshot.contentHash);
  res.setHeader("X-Report-Currency", report.filters.currency);
  res.setHeader("X-Report-Range-Start", report.filters.startDate);
  res.setHeader("X-Report-Range-End", report.filters.endDate);
  res.send(output);
});

router.post("/reports/export/:format",requireUser,requireRole("owner","admin"),async(req,res)=>{
 const businessId = requireBusiness(req);
 const actorUserId = req.user?.id;
 const format=req.params.format;
 if(format!=="pdf"&&format!=="xlsx"){res.status(400).json({error:"Format must be pdf or xlsx."});return;}
 const parsed=schema.safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:"Report filters or data are invalid.",details:parsed.error.flatten()});return;}
 const report=parsed.data as ReportExport,start=new Date(report.filters.startDate+"T00:00:00.000Z"),end=new Date(report.filters.endDate+"T00:00:00.000Z");
 if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||start.toISOString().slice(0,10)!==report.filters.startDate||end.toISOString().slice(0,10)!==report.filters.endDate||start>end){res.status(400).json({error:"The report date range is invalid. End date must be on or after start date."});return;}
 if(!validTimezone(report.filters.timezone)){res.status(400).json({error:"Choose a valid IANA timezone."});return;}
 if(report.charts.some(chart=>chart.series.some(series=>series.values.length!==chart.labels.length))){res.status(400).json({error:"Every chart series must have one numeric value for each label."});return;}
 const filename="kaira-africa-report-"+report.filters.startDate+"-to-"+report.filters.endDate+"."+format;
 const output=format==="pdf"?createPdfReport(report):createXlsxReport(report);
 if (!actorUserId) { res.status(401).json({error:"User session is required."}); return; }
 await db.insert(reportExportEvents).values({ businessId, actorUserId, format, title: report.title, filters: report.filters, action: "generated_and_served" });
 res.setHeader("Content-Type",format==="pdf"?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 res.setHeader("Content-Disposition",'attachment; filename="'+filename+'"');res.setHeader("Cache-Control","private, no-store");res.setHeader("X-Content-Type-Options","nosniff");res.send(output);
});
export default router;