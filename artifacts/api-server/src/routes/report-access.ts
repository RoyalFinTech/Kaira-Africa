import { Router, type IRouter } from "express";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, reportAccessEvents, reportAccessGrants, reports, users } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const grantBody = z.object({
  recipientUserId: z.string().uuid(),
  canView: z.boolean(),
  canDownload: z.boolean(),
}).strict().refine(value => value.canView || value.canDownload, "Grant at least one permission.");

async function findReport(reportId: string, businessId: string) {
  const [report] = await db.select({ id: reports.id }).from(reports).where(and(
    eq(reports.id, reportId), eq(reports.businessId, businessId),
  )).limit(1);
  return report;
}

router.get("/reports/:id/access", requireUser, requireRole("owner", "admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const parsedId = z.string().uuid().safeParse(req.params.id);
  if (!parsedId.success) { res.status(400).json({ error: "Invalid report ID." }); return; }
  if (!await findReport(parsedId.data, businessId)) { res.status(404).json({ error: "Report not found." }); return; }
  const grants = await db.select({
    id: reportAccessGrants.id,
    recipientUserId: reportAccessGrants.recipientUserId,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    role: users.role,
    canView: reportAccessGrants.canView,
    canDownload: reportAccessGrants.canDownload,
    createdAt: reportAccessGrants.createdAt,
    updatedAt: reportAccessGrants.updatedAt,
    revokedAt: reportAccessGrants.revokedAt,
  }).from(reportAccessGrants).innerJoin(users, eq(users.id, reportAccessGrants.recipientUserId))
    .where(and(eq(reportAccessGrants.businessId, businessId), eq(reportAccessGrants.reportId, parsedId.data)))
    .orderBy(desc(reportAccessGrants.createdAt));
  const events = await db.select().from(reportAccessEvents).where(and(
    eq(reportAccessEvents.businessId, businessId), eq(reportAccessEvents.reportId, parsedId.data),
  )).orderBy(desc(reportAccessEvents.createdAt)).limit(100);
  res.setHeader("Cache-Control", "private, no-store");
  res.json({ grants, events });
});

router.post("/reports/:id/access", requireUser, requireRole("owner", "admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const parsedId = z.string().uuid().safeParse(req.params.id);
  if (!parsedId.success) { res.status(400).json({ error: "Invalid report ID." }); return; }
  if (!await findReport(parsedId.data, businessId)) { res.status(404).json({ error: "Report not found." }); return; }
  const parsed = grantBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Report permissions are invalid.", details: parsed.error.flatten() }); return; }
  const [recipient] = await db.select({
    id: users.id, businessId: users.businessId, role: users.role, status: users.status,
  }).from(users).where(eq(users.id, parsed.data.recipientUserId)).limit(1);
  if (!recipient || recipient.businessId !== businessId || recipient.status !== "active" ||
      (recipient.role !== "manager" && recipient.role !== "staff")) {
    res.status(404).json({ error: "An active manager or staff member in this business was not found." });
    return;
  }
  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(reportAccessGrants).where(and(
      eq(reportAccessGrants.businessId, businessId),
      eq(reportAccessGrants.reportId, parsedId.data),
      eq(reportAccessGrants.recipientUserId, recipient.id),
    )).for("update").limit(1);
    const wasActive = Boolean(existing && !existing.revokedAt);
    const now = new Date();
    const [grant] = existing
      ? await tx.update(reportAccessGrants).set({
          grantedByUserId: req.user!.id, canView: parsed.data.canView,
          canDownload: parsed.data.canDownload, revokedAt: null, updatedAt: now,
        }).where(eq(reportAccessGrants.id, existing.id)).returning()
      : await tx.insert(reportAccessGrants).values({
          businessId, reportId: parsedId.data, recipientUserId: recipient.id,
          grantedByUserId: req.user!.id, canView: parsed.data.canView,
          canDownload: parsed.data.canDownload,
        }).returning();
    await tx.insert(reportAccessEvents).values({
      businessId, reportId: parsedId.data, grantId: grant.id,
      actorUserId: req.user!.id, recipientUserId: recipient.id,
      action: wasActive ? "updated" : "granted",
      permissions: { canView: grant.canView, canDownload: grant.canDownload },
    });
    return { grant, wasActive };
  });
  res.status(result.wasActive ? 200 : 201).json(result.grant);
});

router.delete("/reports/:id/access/:recipientUserId", requireUser, requireRole("owner", "admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const parsedId = z.string().uuid().safeParse(req.params.id);
  const parsedRecipient = z.string().uuid().safeParse(req.params.recipientUserId);
  if (!parsedId.success || !parsedRecipient.success) { res.status(400).json({ error: "Invalid report or recipient ID." }); return; }
  if (!await findReport(parsedId.data, businessId)) { res.status(404).json({ error: "Report not found." }); return; }
  const grant = await db.transaction(async (tx) => {
    const [active] = await tx.update(reportAccessGrants).set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(reportAccessGrants.businessId, businessId),
        eq(reportAccessGrants.reportId, parsedId.data),
        eq(reportAccessGrants.recipientUserId, parsedRecipient.data),
        isNull(reportAccessGrants.revokedAt),
      )).returning();
    if (!active) return null;
    await tx.insert(reportAccessEvents).values({
      businessId, reportId: parsedId.data, grantId: active.id,
      actorUserId: req.user!.id, recipientUserId: active.recipientUserId,
      action: "revoked",
      permissions: { canView: active.canView, canDownload: active.canDownload },
    });
    return active;
  });
  if (!grant) { res.status(404).json({ error: "Active report permission was not found." }); return; }
  res.json({ revoked: true, recipientUserId: grant.recipientUserId });
});

export default router;
