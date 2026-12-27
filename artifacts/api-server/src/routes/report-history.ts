import { Router, type IRouter } from "express";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, reportDefinitions } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const filtersSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timezone: z.string().min(1).max(80).optional(),
  currency: z.string().regex(/^[A-Z]{3}$|^ALL$/).optional(),
  period: z.enum(["week","month","quarter","year"]).optional(),
}).strict().refine(v => !v.startDate || !v.endDate || v.startDate <= v.endDate, "End date must not precede start date");
const definitionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).default(""),
  type: z.enum(["revenue","transaction","customer","activity","daily_ledger","inventory","savings","investment","team","statistical","spc"]),
  filters: filtersSchema.default({}),
}).strict();

router.get("/reports/definitions", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const rows = await db.select().from(reportDefinitions)
    .where(and(eq(reportDefinitions.businessId, businessId), isNull(reportDefinitions.archivedAt)))
    .orderBy(desc(reportDefinitions.createdAt)).limit(100);
  res.json(rows);
});

router.post("/reports/definitions", requireUser, requireRole("owner","admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const parsed = definitionSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Report definition is invalid.", details: parsed.error.flatten() }); return; }
  const [row] = await db.insert(reportDefinitions).values({
    businessId, createdBy: req.user!.id, ...parsed.data,
  }).returning();
  res.status(201).json(row);
});

router.post("/reports/definitions/:id/archive", requireUser, requireRole("owner","admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) { res.status(400).json({ error: "Invalid report definition ID." }); return; }
  const [row] = await db.update(reportDefinitions)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reportDefinitions.id, id.data), eq(reportDefinitions.businessId, businessId), isNull(reportDefinitions.archivedAt)))
    .returning({ id: reportDefinitions.id });
  if (!row) { res.status(404).json({ error: "Report definition not found." }); return; }
  res.json({ archived: true, id: row.id });
});

export default router;
