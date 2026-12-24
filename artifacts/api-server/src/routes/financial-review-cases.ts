import { Router, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const uuidSchema = z.string().uuid();
const evidenceReferenceSchema = z.object({
  kind: z.string().trim().min(1).max(64),
  reference: z.string().trim().min(1).max(500).refine(value => {
    const parts = value.split("://");
    return parts.length === 2 &&
      ["evidence", "storage", "document"].includes(parts[0]) &&
      /^[A-Za-z0-9._/-]+$/.test(parts[1]);
  }),
});
const createCaseSchema = z.object({
  caseType: z.enum(["transaction_integrity", "ledger_integrity", "duplicate_candidate", "reconciliation_difference", "risk_flag"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(4000),
  sourceIds: z.array(uuidSchema).min(1).max(10),
  evidence: z.array(evidenceReferenceSchema).max(50).default([]),
});
const updateCaseSchema = z.object({
  assignedTo: uuidSchema.nullable().optional(),
  status: z.enum(["open", "in_review", "pending_approval"]).optional(),
}).refine(value => Object.keys(value).length > 0, "Provide a case assignment or status change.");
const commentSchema = z.object({
  comment: z.string().trim().min(1).max(4000),
  evidence: z.array(evidenceReferenceSchema).max(50).default([]),
});
const resolveSchema = z.object({
  decision: z.enum(["resolved", "dismissed"]),
  reason: z.string().trim().min(3).max(1000),
});

router.get(
  "/audit-reconciliation/cases",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    if (status && !["open", "in_review", "pending_approval", "resolved", "dismissed"].includes(status)) {
      return res.status(400).json({ error: "Invalid case status filter." });
    }
    const result = await pool.query(
      `SELECT id, case_key AS "caseKey", case_type AS "caseType",
              severity, status, title, description, source_refs AS "sourceRefs",
              evidence, assigned_to AS "assignedTo", created_by AS "createdBy",
              updated_by AS "updatedBy", resolution_reason AS "resolutionReason",
              resolved_by AS "resolvedBy", resolved_at AS "resolvedAt",
              created_at AS "createdAt", updated_at AS "updatedAt"
         FROM financial_review_cases
        WHERE business_id = $1 AND ($2::text IS NULL OR status = $2)
        ORDER BY
          CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
          created_at DESC
        LIMIT 500`,
      [businessId, status ?? null],
    );
    return res.json({ cases: result.rows, limit: 500 });
  },
);

router.post(
  "/audit-reconciliation/cases",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const parsed = createCaseSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Provide a valid case type, severity, title, description and 1–10 source record IDs." });
    const ids = [...new Set(parsed.data.sourceIds)];
    if (ids.length !== parsed.data.sourceIds.length) return res.status(400).json({ error: "Source record IDs must be unique." });
    const [txRows, ledgerRows] = await Promise.all([
      pool.query(
        `SELECT id, reference, amount_minor::text AS "amountMinor", currency,
                type, status, customer_id AS "customerId", payment_method AS "paymentMethod",
                created_at AS "createdAt"
           FROM transactions WHERE business_id = $1 AND id = ANY($2::uuid[])`,
        [businessId, ids],
      ),
      pool.query(
        `SELECT id, description, amount_minor::text AS "amountMinor", currency,
                entry_type AS "entryType", status, created_at AS "createdAt"
           FROM daily_ledger_entries WHERE business_id = $1 AND id = ANY($2::uuid[])`,
        [businessId, ids],
      ),
    ]);
    const sourceRefs = [
      ...txRows.rows.map(row => ({ sourceType: "transaction", ...row })),
      ...ledgerRows.rows.map(row => ({ sourceType: "ledger", ...row })),
    ];
    if (sourceRefs.length !== ids.length || new Set(sourceRefs.map(row => row.id)).size !== ids.length) {
      return res.status(404).json({ error: "One or more source records were not found in this business." });
    }
    if (parsed.data.caseType === "transaction_integrity" && txRows.rowCount !== ids.length) {
      return res.status(409).json({ error: "Transaction-integrity cases must reference transaction records only." });
    }
    if (parsed.data.caseType === "ledger_integrity" && ledgerRows.rowCount !== ids.length) {
      return res.status(409).json({ error: "Ledger-integrity cases must reference ledger records only." });
    }
    if (parsed.data.caseType === "reconciliation_difference" && (!txRows.rowCount || !ledgerRows.rowCount)) {
      return res.status(409).json({ error: "A reconciliation-difference case must reference at least one transaction and one ledger entry." });
    }
    if (parsed.data.caseType === "duplicate_candidate") {
      const pair = txRows.rows as Array<{ status: string; customerId: string | null; paymentMethod: string | null; currency: string; amountMinor: string; type: string; createdAt: Date }>;
      if (pair.length !== 2 || ids.length !== 2 ||
          pair[0].status !== "completed" || pair[1].status !== "completed" ||
          !pair[0].customerId || pair[0].customerId !== pair[1].customerId ||
          !pair[0].paymentMethod || pair[0].paymentMethod !== pair[1].paymentMethod ||
          pair[0].currency !== pair[1].currency || pair[0].amountMinor !== pair[1].amountMinor ||
          BigInt(pair[0].amountMinor) <= 0n || pair[0].type !== pair[1].type ||
          Math.abs(new Date(pair[0].createdAt).getTime() - new Date(pair[1].createdAt).getTime()) > 24 * 60 * 60 * 1000) {
        return res.status(409).json({ error: "These transactions do not satisfy the duplicate-candidate rule." });
      }
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const caseKey = randomUUID();
      const inserted = await client.query(
        `INSERT INTO financial_review_cases
           (business_id, case_key, case_type, severity, title, description,
            source_refs, evidence, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $9)
         RETURNING id, case_key AS "caseKey", case_type AS "caseType",
                   severity, status, title, description, source_refs AS "sourceRefs",
                   evidence, assigned_to AS "assignedTo", created_by AS "createdBy",
                   created_at AS "createdAt", updated_at AS "updatedAt"`,
        [businessId, caseKey, parsed.data.caseType, parsed.data.severity,
          parsed.data.title, parsed.data.description, JSON.stringify(sourceRefs),
          JSON.stringify(parsed.data.evidence), req.user!.id],
      );
      const reviewCase = inserted.rows[0];
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'review_case_opened', 'review_case', $3, $4, NULL, $5::jsonb)`,
        [businessId, req.user!.id, reviewCase.id, parsed.data.description, JSON.stringify(reviewCase)],
      );
      await client.query("COMMIT");
      return res.status(201).json({ reviewCase });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

router.patch(
  "/audit-reconciliation/cases/:caseId",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.caseId).success) return res.status(400).json({ error: "A valid case ID is required." });
    const parsed = updateCaseSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Provide a valid assignee or review status." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        `SELECT id, status, assigned_to AS "assignedTo", severity, title,
                resolution_reason AS "resolutionReason", resolved_by AS "resolvedBy"
           FROM financial_review_cases
          WHERE business_id = $1 AND id = $2
          FOR UPDATE`,
        [businessId, req.params.caseId],
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Review case not found in this business." });
      }
      const before = found.rows[0] as { status: string; assignedTo: string | null };
      if (parsed.data.status && !(
        (before.status === "open" && ["in_review", "pending_approval"].includes(parsed.data.status)) ||
        (before.status === "in_review" && parsed.data.status === "pending_approval") ||
        (before.status === "pending_approval" && parsed.data.status === "in_review")
      )) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "Invalid review-case status transition." });
      }
      if (parsed.data.assignedTo) {
        const member = await client.query(
          `SELECT u.id FROM users u
            WHERE u.id = $1 AND u.business_id = $2 AND u.status = 'active'
            UNION
           SELECT tm.user_id AS id FROM team_members tm
            WHERE tm.user_id = $1 AND tm.business_id = $2 AND tm.status = 'active'
            LIMIT 1`,
          [parsed.data.assignedTo, businessId],
        );
        if (!member.rowCount) {
          await client.query("ROLLBACK");
          return res.status(404).json({ error: "The assignee is not an active member of this business." });
        }
      }
      const nextStatus = parsed.data.status ?? before.status;
      const nextAssignee = parsed.data.assignedTo === undefined ? before.assignedTo : parsed.data.assignedTo;
      const updated = await client.query(
        `UPDATE financial_review_cases
            SET status = $3, assigned_to = $4, updated_by = $5, updated_at = now()
          WHERE business_id = $1 AND id = $2
          RETURNING id, case_key AS "caseKey", case_type AS "caseType",
                    severity, status, title, description, source_refs AS "sourceRefs",
                    evidence, assigned_to AS "assignedTo", updated_by AS "updatedBy",
                    updated_at AS "updatedAt"`,
        [businessId, req.params.caseId, nextStatus, nextAssignee, req.user!.id],
      );
      const eventType = parsed.data.assignedTo !== undefined && parsed.data.status === undefined
        ? "review_case_assigned" : "review_case_status_changed";
      const reason = eventType === "review_case_assigned"
        ? "Review case assignment updated"
        : "Review case status changed";
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, $3, 'review_case', $4, $5, $6::jsonb, $7::jsonb)`,
        [businessId, req.user!.id, eventType, req.params.caseId, reason, JSON.stringify(before), JSON.stringify(updated.rows[0])],
      );
      await client.query("COMMIT");
      return res.json({ reviewCase: updated.rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

router.get(
  "/audit-reconciliation/cases/:caseId/comments",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.caseId).success) return res.status(400).json({ error: "A valid case ID is required." });
    const result = await pool.query(
      `SELECT c.id, c.author_user_id AS "authorUserId", c.comment,
              c.evidence, c.created_at AS "createdAt"
         FROM financial_review_case_comments c
         JOIN financial_review_cases f ON f.id = c.case_id AND f.business_id = c.business_id
        WHERE c.business_id = $1 AND c.case_id = $2
        ORDER BY c.created_at ASC
        LIMIT 500`,
      [businessId, req.params.caseId],
    );
    return res.json({ comments: result.rows, limit: 500 });
  },
);

router.post(
  "/audit-reconciliation/cases/:caseId/comments",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.caseId).success) return res.status(400).json({ error: "A valid case ID is required." });
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Provide a comment of 1 to 4000 characters and valid evidence references." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        "SELECT id FROM financial_review_cases WHERE business_id = $1 AND id = $2 FOR UPDATE",
        [businessId, req.params.caseId],
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Review case not found in this business." });
      }
      const inserted = await client.query(
        `INSERT INTO financial_review_case_comments
           (business_id, case_id, author_user_id, comment, evidence)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id, author_user_id AS "authorUserId", comment, evidence, created_at AS "createdAt"`,
        [businessId, req.params.caseId, req.user!.id, parsed.data.comment, JSON.stringify(parsed.data.evidence)],
      );
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'review_case_comment_added', 'review_case_comment', $3, $4, NULL, $5::jsonb)`,
        [businessId, req.user!.id, inserted.rows[0].id, parsed.data.comment, JSON.stringify(inserted.rows[0])],
      );
      await client.query("COMMIT");
      return res.status(201).json({ comment: inserted.rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

router.post(
  "/audit-reconciliation/cases/:caseId/resolve",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.caseId).success) return res.status(400).json({ error: "A valid case ID is required." });
    const parsed = resolveSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Select resolved or dismissed and provide a reason of 3 to 1000 characters." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        `SELECT id, status, created_by AS "createdBy", severity, title, resolution_reason AS "resolutionReason"
           FROM financial_review_cases
          WHERE business_id = $1 AND id = $2
          FOR UPDATE`,
        [businessId, req.params.caseId],
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Review case not found in this business." });
      }
      const before = found.rows[0] as { status: string; createdBy: string };
      if (before.status !== "pending_approval") {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "Move the case to pending approval before resolving or dismissing it." });
      }
      if (before.createdBy === req.user!.id) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "The case creator cannot approve or dismiss their own case. A different owner/admin must make the final decision." });
      }
      const updated = await client.query(
        `UPDATE financial_review_cases
            SET status = $3, resolution_reason = $4, resolved_by = $5,
                resolved_at = now(), updated_by = $5, updated_at = now()
          WHERE business_id = $1 AND id = $2
          RETURNING id, case_key AS "caseKey", case_type AS "caseType",
                    severity, status, title, description, source_refs AS "sourceRefs",
                    evidence, assigned_to AS "assignedTo", resolution_reason AS "resolutionReason",
                    resolved_by AS "resolvedBy", resolved_at AS "resolvedAt",
                    updated_at AS "updatedAt"`,
        [businessId, req.params.caseId, parsed.data.decision, parsed.data.reason, req.user!.id],
      );
      const eventType = parsed.data.decision === "resolved" ? "review_case_resolved" : "review_case_dismissed";
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, $3, 'review_case', $4, $5, $6::jsonb, $7::jsonb)`,
        [businessId, req.user!.id, eventType, req.params.caseId, parsed.data.reason, JSON.stringify(before), JSON.stringify(updated.rows[0])],
      );
      await client.query("COMMIT");
      return res.json({ reviewCase: updated.rows[0], financialRecordsModified: false });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

export default router;
