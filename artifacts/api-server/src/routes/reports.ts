import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, reportSnapshots, type Report } from "@workspace/db";
import { ListReportsResponse, GenerateReportBody, GenerateReportResponse } from "@workspace/api-zod";
import { requireUser, requireBusiness } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { listReports, generateReport } from "../repositories/reports";
import { generateSnapshotExplanation } from "../lib/report-snapshot-explanation";
import { hasReportPermission } from "../lib/report-access";

const router: IRouter = Router();

function serialize(report: Report) {
  return {
    id: report.id, name: report.name, description: report.description,
    type: report.type, status: report.status, period: report.period,
    generatedAt: report.generatedAt?.toISOString() ?? null,
    downloadUrl: report.downloadUrl, createdAt: report.createdAt.toISOString(),
  };
}

router.get("/reports", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const rows = await listReports(businessId);
  const user = req.user!;
  const visibleEntries = user.role === "owner" || user.role === "admin"
    ? rows.map(report => ({ report, canView: true }))
    : (await Promise.all(rows.map(async (report) => {
        if (report.createdBy === user.id) return { report, canView: true };
        const canView = await hasReportPermission({ businessId, reportId: report.id, userId: user.id, role: user.role, permission: "view" });
        if (canView) return { report, canView: true };
        const canDownload = await hasReportPermission({ businessId, reportId: report.id, userId: user.id, role: user.role, permission: "download" });
        return canDownload ? { report, canView: false } : null;
      }))).filter((entry): entry is { report: Report; canView: boolean } => entry !== null);
  res.json(ListReportsResponse.parse(visibleEntries.map(({ report, canView }) => {
    const serialized = serialize(report);
    return canView ? serialized : { ...serialized, description: "" };
  })));
});

router.get("/reports/:id/snapshot", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) { res.status(400).json({ error: "Invalid report ID." }); return; }
  const [snapshot] = await db.select().from(reportSnapshots).where(and(
    eq(reportSnapshots.businessId, businessId),
    eq(reportSnapshots.reportId, id.data),
  )).limit(1);
  if (!snapshot) { res.status(404).json({ error: "Report snapshot not found." }); return; }
  if (snapshot.createdBy !== req.user!.id && !await hasReportPermission({ businessId, reportId: id.data, userId: req.user!.id, role: req.user!.role, permission: "view" })) {
    res.status(403).json({ error: "You do not have permission to view this report." }); return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  res.json(snapshot);
});

router.post("/reports/:id/explanation", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) { res.status(400).json({ error: "Invalid report ID." }); return; }
  const [snapshot] = await db.select().from(reportSnapshots).where(and(
    eq(reportSnapshots.businessId, businessId),
    eq(reportSnapshots.reportId, id.data),
  )).limit(1);
  if (!snapshot) { res.status(404).json({ error: "Report snapshot not found." }); return; }
  if (snapshot.createdBy !== req.user!.id && !await hasReportPermission({ businessId, reportId: id.data, userId: req.user!.id, role: req.user!.role, permission: "view" })) {
    res.status(403).json({ error: "You do not have permission to view this report." }); return;
  }
  const coverage = snapshot.sourceCoverage as Record<string, unknown>;
  if (coverage.status !== "complete" || coverage.aggregateOnly !== true || coverage.personalDataIncluded !== false) {
    res.status(422).json({ error: "This snapshot does not meet the aggregate-only evidence requirements for AI explanation." });
    return;
  }
  const result = await generateSnapshotExplanation(snapshot);
  res.setHeader("Cache-Control", "private, no-store");
  res.json({
    reportId: snapshot.reportId,
    snapshotId: snapshot.id,
    snapshotHash: snapshot.contentHash,
    reportType: snapshot.reportType,
    filters: snapshot.filters,
    timezone: snapshot.timezone,
    methodVersion: snapshot.methodVersion,
    sourceCoverage: snapshot.sourceCoverage,
    sourceWatermarks: snapshot.sourceWatermarks,
    generatedAt: new Date().toISOString(),
    ...result,
  });
});

router.post("/reports/generate", requireUser, validate({ body: GenerateReportBody }), async (req, res) => {
  const businessId = requireBusiness(req);
  if (req.body.type === "team") {
    res.status(422).json({ error: "Team reports are not yet backed by an approved source dataset." });
    return;
  }
  const hasStart = Boolean(req.body.startDate);
  const hasEnd = Boolean(req.body.endDate);
  if (hasStart !== hasEnd) { res.status(400).json({ error: "Provide both startDate and endDate, or neither." }); return; }
  if (hasStart) {
    const start = new Date(req.body.startDate);
    const end = new Date(req.body.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || req.body.startDate > req.body.endDate) {
      res.status(400).json({ error: "The report date range is invalid." });
      return;
    }
  }
  const currency = req.body.currency ?? "ALL";
  if (currency !== "ALL" && !["revenue", "transaction", "daily_ledger", "inventory", "savings", "investment"].includes(req.body.type)) {
    res.status(400).json({ error: "Currency filtering is available only for revenue, transaction, Daily Ledger, Inventory, Savings and Investment reports." });
    return;
  }
  const report = await generateReport(businessId, { ...req.body, currency, actorUserId: req.user?.id });
  res.status(201).json(GenerateReportResponse.parse(serialize(report)));
});

export default router;
