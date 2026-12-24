import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, reports } from "@workspace/db";
import { requireRole } from "../middlewares/auth";
import { createReportPdf, createReportXlsx } from "../lib/report-export";
import {
  ListReportsResponse,
  GenerateReportBody,
  GenerateReportResponse,
} from "@workspace/api-zod";
import { requireUser, requireBusiness } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { listReports, generateReport } from "../repositories/reports";
import type { Report } from "@workspace/db";

const router: IRouter = Router();

function serialize(report: Report) {
  return {
    id: report.id,
    name: report.name,
    description: report.description,
    type: report.type,
    status: report.status,
    period: report.period,
    generatedAt: report.generatedAt?.toISOString() ?? null,
    downloadUrl: report.downloadUrl,
    createdAt: report.createdAt.toISOString(),
  };
}

router.get("/reports", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const rows = await listReports(businessId);
  res.json(ListReportsResponse.parse(rows.map(serialize)));
});

router.post(
  "/reports/generate",
  requireUser,
  validate({ body: GenerateReportBody }),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const report = await generateReport(businessId, req.body);
    res.status(201).json(GenerateReportResponse.parse(serialize(report)));
  },
);

router.get("/reports/:reportId/export", requireUser, requireRole("owner", "admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const format = String(req.query.format ?? "").toLowerCase();
  if (format !== "pdf" && format !== "xlsx") { res.status(400).json({ error: "format must be pdf or xlsx." }); return; }
  const reportId = String(req.params.reportId ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId)) { res.status(400).json({ error: "Invalid report ID." }); return; }
  const [report] = await db.select().from(reports).where(and(eq(reports.id, reportId), eq(reports.businessId, businessId))).limit(1);
  if (!report || report.status !== "available") { res.status(404).json({ error: "Report not found." }); return; }
  const safeName = "kaira-africa-" + report.type + "-report-" + report.id.slice(0, 8);
  res.setHeader("Cache-Control", "private, no-store");
  if (format === "pdf") { res.setHeader("Content-Type", "application/pdf"); res.setHeader("Content-Disposition", "attachment; filename=\"" + safeName + ".pdf\""); res.send(createReportPdf(report)); return; }
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=\"" + safeName + ".xlsx\"");
  res.send(createReportXlsx(report));
});

export default router;
