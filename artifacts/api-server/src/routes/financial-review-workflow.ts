import { Router, type IRouter } from "express";
import { z } from "zod";
import { pool } from "@workspace/db";
import { buildFinancialIntegrityReport } from "../repositories/financial-integrity";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const uuidSchema = z.string().uuid();
const reviewSchema = z.object({
  transactionIds: z.array(uuidSchema).length(2).refine(ids => ids[0] !== ids[1], "Select two different transactions."),
  decision: z.enum(["confirmed_duplicate", "not_duplicate", "needs_evidence"]),
  reason: z.string().trim().min(3).max(1000),
});
const DAY_MS = 24 * 60 * 60 * 1000;

/** Reconciliation status is derived only from explicit active links. */
router.get(
  "/audit-reconciliation/status",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      `WITH transaction_allocations AS (
         SELECT transaction_id, SUM(amount_minor)::numeric AS allocated
           FROM financial_reconciliation_links
          WHERE business_id = $1 AND reversed_at IS NULL
          GROUP BY transaction_id
       ),
       ledger_allocations AS (
         SELECT ledger_entry_id, SUM(amount_minor)::numeric AS allocated
           FROM financial_reconciliation_links
          WHERE business_id = $1 AND reversed_at IS NULL
          GROUP BY ledger_entry_id
       ),
       transaction_state AS (
         SELECT 'transaction'::text AS source, t.currency,
                t.amount_minor::numeric AS amount,
                COALESCE(a.allocated, 0)::numeric AS allocated,
                CASE
                  WHEN t.amount_minor <= 0 OR COALESCE(a.allocated, 0) > t.amount_minor OR NULLIF(btrim(t.reference), '') IS NULL THEN 'exception'
                  WHEN COALESCE(a.allocated, 0) = 0 THEN 'unmatched'
                  WHEN COALESCE(a.allocated, 0) < t.amount_minor THEN 'partially_matched'
                  ELSE 'matched'
                END AS status
           FROM transactions t
           LEFT JOIN transaction_allocations a ON a.transaction_id = t.id
          WHERE t.business_id = $1 AND t.status = 'completed'
       ),
       ledger_state AS (
         SELECT 'ledger'::text AS source, d.currency,
                d.amount_minor::numeric AS amount,
                COALESCE(a.allocated, 0)::numeric AS allocated,
                CASE
                  WHEN d.amount_minor <= 0 OR COALESCE(a.allocated, 0) > d.amount_minor OR NULLIF(btrim(d.description), '') IS NULL THEN 'exception'
                  WHEN COALESCE(a.allocated, 0) = 0 THEN 'unmatched'
                  WHEN COALESCE(a.allocated, 0) < d.amount_minor THEN 'partially_matched'
                  ELSE 'matched'
                END AS status
           FROM daily_ledger_entries d
           LEFT JOIN ledger_allocations a ON a.ledger_entry_id = d.id
          WHERE d.business_id = $1
       ),
       all_state AS (
         SELECT * FROM transaction_state
         UNION ALL
         SELECT * FROM ledger_state
       )
       SELECT source, currency, status,
              COUNT(*)::text AS "recordCount",
              COALESCE(SUM(amount), 0)::text AS "totalMinor",
              COALESCE(SUM(allocated), 0)::text AS "allocatedMinor",
              COALESCE(SUM(amount - allocated), 0)::text AS "outstandingMinor"
         FROM all_state
        GROUP BY source, currency, status
        ORDER BY source, currency, status`,
      [businessId],
    );
    res.json({
      generatedAt: new Date().toISOString(),
      byCurrency: result.rows,
      statuses: ["matched", "partially_matched", "unmatched", "exception"],
      safeguards: {
        matchingRequiresExplicitLink: true,
        amountDateSimilarityCreatesNoMatch: true,
        currencyConversionApplied: false,
        financialSourceRecordsModified: false,
      },
    });
  },
);

/** Recent eligible source records for the explicit link form. */
router.get(
  "/audit-reconciliation/available-sources",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const [transactions, ledgerEntries] = await Promise.all([
      pool.query(
        `SELECT t.id, t.reference, t.amount_minor::text AS "amountMinor",
                t.currency, t.type, t.created_at AS "createdAt",
                (t.amount_minor::numeric - COALESCE(a.allocated, 0))::text AS "remainingMinor"
           FROM transactions t
           LEFT JOIN (
             SELECT transaction_id, SUM(amount_minor)::numeric AS allocated
               FROM financial_reconciliation_links
              WHERE business_id = $1 AND reversed_at IS NULL
              GROUP BY transaction_id
           ) a ON a.transaction_id = t.id
          WHERE t.business_id = $1 AND t.status = 'completed'
            AND t.amount_minor > 0
            AND NULLIF(btrim(t.reference), '') IS NOT NULL
            AND t.amount_minor::numeric > COALESCE(a.allocated, 0)
          ORDER BY t.created_at DESC
          LIMIT 251`,
        [businessId],
      ),
      pool.query(
        `SELECT d.id, d.description, d.amount_minor::text AS "amountMinor",
                d.currency, d.entry_type AS "entryType", d.created_at AS "createdAt",
                (d.amount_minor::numeric - COALESCE(a.allocated, 0))::text AS "remainingMinor"
           FROM daily_ledger_entries d
           LEFT JOIN (
             SELECT ledger_entry_id, SUM(amount_minor)::numeric AS allocated
               FROM financial_reconciliation_links
              WHERE business_id = $1 AND reversed_at IS NULL
              GROUP BY ledger_entry_id
           ) a ON a.ledger_entry_id = d.id
          WHERE d.business_id = $1 AND d.amount_minor > 0
            AND NULLIF(btrim(d.description), '') IS NOT NULL
            AND d.amount_minor::numeric > COALESCE(a.allocated, 0)
          ORDER BY d.created_at DESC
          LIMIT 251`,
        [businessId],
      ),
    ]);
    res.json({
      transactions: transactions.rows.slice(0, 250),
      ledgerEntries: ledgerEntries.rows.slice(0, 250),
      coverage: {
        transactionRowsTruncated: transactions.rows.length > 250,
        ledgerRowsTruncated: ledgerEntries.rows.length > 250,
        limitPerSource: 250,
      },
      safeguards: {
        onlyCompletedTransactions: true,
        fullyAllocatedRecordsExcluded: true,
        invalidReferenceOrDescriptionExcluded: true,
        noImplicitMatching: true,
      },
    });
  },
);

/** Latest owner/admin decisions for duplicate candidates in this business. */
router.get(
  "/audit-reconciliation/duplicate-reviews",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      `SELECT id, candidate_key AS "candidateKey",
              transaction_ids AS "transactionIds", decision, reason,
              candidate_snapshot AS "candidateSnapshot",
              reviewer_user_id AS "reviewerUserId", reviewed_at AS "reviewedAt"
         FROM (
           SELECT r.*,
                  ROW_NUMBER() OVER (
                    PARTITION BY candidate_key
                    ORDER BY reviewed_at DESC, id DESC
                  ) AS review_rank
             FROM financial_duplicate_reviews r
            WHERE business_id = $1
         ) latest
        WHERE review_rank = 1
        ORDER BY reviewed_at DESC
        LIMIT 500`,
      [businessId],
    );
    res.json({ reviews: result.rows, limit: 500, decisionsAreAppendOnly: true });
  },
);

/** Record a review decision only after revalidating the exact candidate rule server-side. */
router.post(
  "/audit-reconciliation/duplicate-reviews",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Provide two different transaction IDs, a valid decision and a reason of 3 to 1000 characters." });
    }
    const sortedIds = [...parsed.data.transactionIds].sort();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const source = await client.query(
        `SELECT id, reference, amount_minor::text AS amount_minor, currency,
                type, status, customer_id, payment_method, created_at
           FROM transactions
          WHERE business_id = $1 AND id = ANY($2::uuid[])
          FOR SHARE`,
        [businessId, sortedIds],
      );
      if (source.rowCount !== 2) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Both candidate transactions must exist in the active business." });
      }
      const rows = source.rows as Array<{
        id: string; reference: string; amount_minor: string; currency: string;
        type: string; status: string; customer_id: string | null;
        payment_method: string | null; created_at: Date;
      }>;
      const [a, b] = rows;
      const validPair =
        a.status === "completed" && b.status === "completed" &&
        !!a.customer_id && a.customer_id === b.customer_id &&
        !!a.payment_method && a.payment_method === b.payment_method &&
        a.currency === b.currency && a.amount_minor === b.amount_minor &&
        BigInt(a.amount_minor) > 0n && a.type === b.type &&
        Math.abs(new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) <= DAY_MS;
      if (!validPair) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "These records do not satisfy the current duplicate-candidate rule. No review was saved." });
      }
      const candidateKey = [
        a.customer_id, a.currency, a.amount_minor, a.type, a.payment_method, ...sortedIds,
      ].join("|");
      const previous = await client.query(
        `SELECT decision, reason, reviewer_user_id AS "reviewerUserId", reviewed_at AS "reviewedAt"
           FROM financial_duplicate_reviews
          WHERE business_id = $1 AND candidate_key = $2
          ORDER BY reviewed_at DESC, id DESC
          LIMIT 1`,
        [businessId, candidateKey],
      );
      const snapshot = {
        customerId: a.customer_id,
        currency: a.currency,
        amountMinor: a.amount_minor,
        transactionType: a.type,
        paymentMethod: a.payment_method,
        transactions: rows.map(row => ({
          id: row.id, reference: row.reference, createdAt: new Date(row.created_at).toISOString(),
        })).sort((x, y) => x.id.localeCompare(y.id)),
        candidateWindowHours: 24,
        ruleVersion: "duplicate-payment-candidate-1",
      };
      const inserted = await client.query(
        `INSERT INTO financial_duplicate_reviews
           (business_id, candidate_key, transaction_ids, decision, reason, candidate_snapshot, reviewer_user_id)
         VALUES ($1, $2, $3::uuid[], $4, $5, $6::jsonb, $7)
         RETURNING id, candidate_key AS "candidateKey", transaction_ids AS "transactionIds",
                   decision, reason, candidate_snapshot AS "candidateSnapshot",
                   reviewer_user_id AS "reviewerUserId", reviewed_at AS "reviewedAt"`,
        [businessId, candidateKey, sortedIds, parsed.data.decision, parsed.data.reason, JSON.stringify(snapshot), req.user!.id],
      );
      const review = inserted.rows[0];
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'duplicate_candidate_reviewed', 'duplicate_candidate', $3, $4, $5::jsonb, $6::jsonb)`,
        [
          businessId, req.user!.id, review.id, parsed.data.reason,
          previous.rowCount ? JSON.stringify(previous.rows[0]) : null,
          JSON.stringify({ ...review, candidateSnapshot: snapshot }),
        ],
      );
      await client.query("COMMIT");
      return res.status(201).json({
        review,
        candidateOnly: true,
        duplicateAutomaticallyDeclared: false,
        financialRecordsModified: false,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);


/** Immutable point-in-time reconciliation run snapshots. */
router.get(
  "/audit-reconciliation/runs",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      \`SELECT id, actor_user_id AS "actorUserId", method_version AS "methodVersion",
              status_snapshot AS "statusSnapshot", integrity_snapshot AS "integritySnapshot",
              created_at AS "createdAt"
         FROM financial_reconciliation_runs
        WHERE business_id = $1
        ORDER BY created_at DESC
        LIMIT 50\`,
      [businessId],
    );
    return res.json({ runs: result.rows, limit: 50, snapshotsAreImmutable: true });
  },
);

router.post(
  "/audit-reconciliation/runs",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
      const [txRows, ledgerRows] = await Promise.all([
        client.query(
          \`SELECT id, reference, amount_minor::text AS "amountMinor", currency,
                  type, status, customer_id AS "customerId",
                  payment_method AS "paymentMethod", created_at AS "createdAt"
             FROM transactions
            WHERE business_id = $1
            ORDER BY created_at DESC
            LIMIT 5001\`,
          [businessId],
        ),
        client.query(
          \`SELECT id, amount_minor::text AS "amountMinor", currency, description,
                  entry_type AS "entryType", status, created_at AS "createdAt"
             FROM daily_ledger_entries
            WHERE business_id = $1
            ORDER BY created_at DESC
            LIMIT 5001\`,
          [businessId],
        ),
      ]);
      const transactionTruncated = txRows.rows.length > 5000;
      const ledgerTruncated = ledgerRows.rows.length > 5000;
      const integritySnapshot = buildFinancialIntegrityReport(
        txRows.rows.slice(0, 5000),
        ledgerRows.rows.slice(0, 5000),
        { transactionTruncated, ledgerTruncated, scanLimit: 5000 },
      );

      const statusRows = await client.query(
        \`WITH transaction_allocations AS (
           SELECT transaction_id, SUM(amount_minor)::numeric AS allocated
             FROM financial_reconciliation_links
            WHERE business_id = $1 AND reversed_at IS NULL
            GROUP BY transaction_id
         ),
         ledger_allocations AS (
           SELECT ledger_entry_id, SUM(amount_minor)::numeric AS allocated
             FROM financial_reconciliation_links
            WHERE business_id = $1 AND reversed_at IS NULL
            GROUP BY ledger_entry_id
         ),
         transaction_state AS (
           SELECT 'transaction'::text AS source, t.currency,
                  t.amount_minor::numeric AS amount,
                  COALESCE(a.allocated, 0)::numeric AS allocated,
                  CASE
                    WHEN t.amount_minor <= 0 OR COALESCE(a.allocated, 0) > t.amount_minor OR NULLIF(btrim(t.reference), '') IS NULL THEN 'exception'
                    WHEN COALESCE(a.allocated, 0) = 0 THEN 'unmatched'
                    WHEN COALESCE(a.allocated, 0) < t.amount_minor THEN 'partially_matched'
                    ELSE 'matched'
                  END AS status
             FROM transactions t
             LEFT JOIN transaction_allocations a ON a.transaction_id = t.id
            WHERE t.business_id = $1 AND t.status = 'completed'
         ),
         ledger_state AS (
           SELECT 'ledger'::text AS source, d.currency,
                  d.amount_minor::numeric AS amount,
                  COALESCE(a.allocated, 0)::numeric AS allocated,
                  CASE
                    WHEN d.amount_minor <= 0 OR COALESCE(a.allocated, 0) > d.amount_minor OR NULLIF(btrim(d.description), '') IS NULL THEN 'exception'
                    WHEN COALESCE(a.allocated, 0) = 0 THEN 'unmatched'
                    WHEN COALESCE(a.allocated, 0) < d.amount_minor THEN 'partially_matched'
                    ELSE 'matched'
                  END AS status
             FROM daily_ledger_entries d
             LEFT JOIN ledger_allocations a ON a.ledger_entry_id = d.id
            WHERE d.business_id = $1
         ),
         all_state AS (
           SELECT * FROM transaction_state
           UNION ALL
           SELECT * FROM ledger_state
         )
         SELECT source, currency, status, COUNT(*)::text AS "recordCount",
                COALESCE(SUM(amount), 0)::text AS "totalMinor",
                COALESCE(SUM(allocated), 0)::text AS "allocatedMinor",
                COALESCE(SUM(amount - allocated), 0)::text AS "outstandingMinor"
           FROM all_state
          GROUP BY source, currency, status
          ORDER BY source, currency, status\`,
        [businessId],
      );
      const statusSnapshot = {
        generatedAt: new Date().toISOString(),
        byCurrency: statusRows.rows,
        safeguards: {
          matchingRequiresExplicitLink: true,
          amountDateSimilarityCreatesNoMatch: true,
          currencyConversionApplied: false,
          financialSourceRecordsModified: false,
        },
      };
      const inserted = await client.query(
        \`INSERT INTO financial_reconciliation_runs
           (business_id, actor_user_id, method_version, status_snapshot, integrity_snapshot)
         VALUES ($1, $2, 'phase4-reconciliation-2', $3::jsonb, $4::jsonb)
         RETURNING id, actor_user_id AS "actorUserId", method_version AS "methodVersion",
                   status_snapshot AS "statusSnapshot", integrity_snapshot AS "integritySnapshot",
                   created_at AS "createdAt"\`,
        [businessId, req.user!.id, JSON.stringify(statusSnapshot), JSON.stringify(integritySnapshot)],
      );
      const run = inserted.rows[0];
      await client.query(
        \`INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'reconciliation_run_created', 'reconciliation_run', $3,
                 'Manual reconciliation run snapshot', NULL, $4::jsonb)\`,
        [businessId, req.user!.id, run.id, JSON.stringify({
          runId: run.id,
          methodVersion: run.methodVersion,
          transactionRowsScanned: integritySnapshot.scanCoverage.transactionRowsScanned,
          ledgerRowsScanned: integritySnapshot.scanCoverage.ledgerRowsScanned,
          riskFlagCount: integritySnapshot.riskFlags.length,
          duplicateCandidateCount: integritySnapshot.duplicatePaymentCandidates.length,
          currencyStatusGroups: statusSnapshot.byCurrency.length,
          financialSourceRecordsModified: false,
        })],
      );
      await client.query("COMMIT");
      return res.status(201).json({ run, financialSourceRecordsModified: false });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

export default router;
