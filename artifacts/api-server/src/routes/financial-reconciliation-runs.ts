import { Router, type IRouter } from "express";
import { createHash } from "node:crypto";
import { db, pool, reportExportEvents } from "@workspace/db";
import { createPdfReport, createXlsxReport, type ReportExport } from "../lib/report-export";
import type { PoolClient } from "pg";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const METHOD_VERSION = "kaira-reconciliation-1.0";

/**
 * Explainable rule-based indicators. These are review prompts, not fraud
 * findings. Every query is bounded by the authenticated business.
 */
async function buildSnapshot(client: PoolClient, businessId: string) {
  const status = await client.query(
    `WITH ta AS (
       SELECT transaction_id, SUM(amount_minor)::numeric allocated
         FROM financial_reconciliation_links
        WHERE business_id = $1 AND reversed_at IS NULL GROUP BY transaction_id
     ), la AS (
       SELECT ledger_entry_id, SUM(amount_minor)::numeric allocated
         FROM financial_reconciliation_links
        WHERE business_id = $1 AND reversed_at IS NULL GROUP BY ledger_entry_id
     ), states AS (
       SELECT 'transaction'::text source, currency, amount_minor::numeric amount,
              COALESCE(ta.allocated,0)::numeric allocated,
              CASE WHEN amount_minor <= 0 OR COALESCE(ta.allocated,0)>amount_minor OR NULLIF(btrim(reference),'') IS NULL THEN 'exception'
                   WHEN COALESCE(ta.allocated,0)=0 THEN 'unmatched'
                   WHEN COALESCE(ta.allocated,0)<amount_minor THEN 'partially_matched'
                   ELSE 'matched' END status
         FROM transactions t LEFT JOIN ta ON ta.transaction_id=t.id
        WHERE business_id=$1 AND t.status='completed'
       UNION ALL
       SELECT 'ledger', currency, amount_minor::numeric,
              COALESCE(la.allocated,0)::numeric,
              CASE WHEN amount_minor <= 0 OR COALESCE(la.allocated,0)>amount_minor OR NULLIF(btrim(description),'') IS NULL THEN 'exception'
                   WHEN COALESCE(la.allocated,0)=0 THEN 'unmatched'
                   WHEN COALESCE(la.allocated,0)<amount_minor THEN 'partially_matched'
                   ELSE 'matched' END
         FROM daily_ledger_entries d LEFT JOIN la ON la.ledger_entry_id=d.id
        WHERE business_id=$1
     )
     SELECT source,currency,status,COUNT(*)::text record_count,
            COALESCE(SUM(amount),0)::text total_minor,
            COALESCE(SUM(allocated),0)::text allocated_minor
       FROM states GROUP BY source,currency,status ORDER BY source,currency,status`,
    [businessId],
  );

  const [invalid, future, frequency, outliers] = await Promise.all([
    client.query(
      `SELECT
         (SELECT COUNT(*) FROM transactions WHERE business_id=$1 AND (amount_minor<=0 OR NULLIF(btrim(reference),'') IS NULL))::text transaction_count,
         (SELECT COUNT(*) FROM daily_ledger_entries WHERE business_id=$1 AND (amount_minor<=0 OR NULLIF(btrim(description),'') IS NULL))::text ledger_count`,
      [businessId],
    ),
    client.query(
      `SELECT COUNT(*)::text count FROM transactions
        WHERE business_id=$1 AND created_at > now() + interval '5 minutes'`,
      [businessId],
    ),
    client.query(
      `SELECT COUNT(*)::text count FROM (
         SELECT customer_id,currency,payment_method,date_trunc('hour',created_at) hour_bucket
           FROM transactions
          WHERE business_id=$1 AND status='completed' AND customer_id IS NOT NULL
            AND payment_method IS NOT NULL
          GROUP BY customer_id,currency,payment_method,date_trunc('hour',created_at)
         HAVING COUNT(*) >= 5
       ) bursts`,
      [businessId],
    ),
    client.query(
      `WITH currency_baseline AS (
         SELECT currency, COUNT(*) n,
                percentile_cont(0.5) WITHIN GROUP (ORDER BY amount_minor::numeric) median_minor
           FROM transactions
          WHERE business_id=$1 AND status='completed' AND amount_minor>0
          GROUP BY currency
       )
       SELECT COUNT(*)::text count
         FROM transactions t JOIN currency_baseline b ON b.currency=t.currency
        WHERE t.business_id=$1 AND t.status='completed' AND t.amount_minor>0
          AND b.n >= 5 AND b.median_minor > 0
          AND t.amount_minor::numeric > b.median_minor * 5`,
      [businessId],
    ),
  ]);

  const flags = [
    { code: "invalid_source_fields", severity: "high", count: Number(invalid.rows[0].transaction_count) + Number(invalid.rows[0].ledger_count), threshold: "Non-positive amount or missing reference/description", interpretation: "Source records need data-quality review." },
    { code: "future_dated_transactions", severity: "medium", count: Number(future.rows[0].count), threshold: "Created more than five minutes in the future", interpretation: "Check device clocks, imported timestamps and source entry." },
    { code: "high_frequency_payment_groups", severity: "medium", count: Number(frequency.rows[0].count), threshold: "At least five completed payments per customer, currency, method and hour", interpretation: "May be legitimate repeated payments; verify supporting evidence." },
    { code: "large_amount_outliers", severity: "medium", count: Number(outliers.rows[0].count), threshold: "Amount greater than five times currency median, with at least five observations", interpretation: "Statistical outlier only; business context is required." },
  ];
  return {
    methodVersion: METHOD_VERSION,
    generatedAt: new Date().toISOString(),
    statusByCurrency: status.rows,
    riskFlags: flags,
    safeguards: {
      businessScoped: true,
      exactMinorUnits: true,
      currenciesKeptSeparate: true,
      implicitMatching: false,
      sourceRecordsModified: false,
      riskFlagsAreProofOfFraud: false,
      thresholdsAreHeuristics: true,
    },
  };
}

async function collectSourceCoverage(client: PoolClient, businessId: string) {
  const result = await client.query(
    `SELECT source, record_count AS "recordCount", latest_record_at AS "latestRecordAt"
       FROM (
         SELECT 'transactions'::text source, COUNT(*)::text record_count, MAX(created_at)::text latest_record_at FROM transactions WHERE business_id=$1
         UNION ALL SELECT 'daily_ledger', COUNT(*)::text, MAX(created_at)::text FROM daily_ledger_entries WHERE business_id=$1
         UNION ALL SELECT 'customers', COUNT(*)::text, MAX(created_at)::text FROM customers WHERE business_id=$1
         UNION ALL SELECT 'inventory_products', COUNT(*)::text, MAX(created_at)::text FROM inventory_products WHERE business_id=$1
         UNION ALL SELECT 'inventory_movements', COUNT(*)::text, MAX(created_at)::text FROM inventory_movements WHERE business_id=$1
         UNION ALL SELECT 'savings_goals', COUNT(*)::text, MAX(created_at)::text FROM savings_goals WHERE business_id=$1
         UNION ALL SELECT 'savings_entries', COUNT(*)::text, MAX(created_at)::text FROM savings_entries WHERE business_id=$1
         UNION ALL SELECT 'investment_plans', COUNT(*)::text, MAX(created_at)::text FROM investment_plans WHERE business_id=$1
         UNION ALL SELECT 'investment_daily_records', COUNT(*)::text, MAX(created_at)::text FROM investment_daily_records WHERE business_id=$1
         UNION ALL SELECT 'financial_reconciliation_links', COUNT(*)::text, MAX(created_at)::text FROM financial_reconciliation_links WHERE business_id=$1
         UNION ALL SELECT 'financial_duplicate_reviews', COUNT(*)::text, MAX(reviewed_at)::text FROM financial_duplicate_reviews WHERE business_id=$1
         UNION ALL SELECT 'financial_review_cases', COUNT(*)::text, MAX(created_at)::text FROM financial_review_cases WHERE business_id=$1
         UNION ALL SELECT 'financial_review_case_comments', COUNT(*)::text, MAX(created_at)::text FROM financial_review_case_comments WHERE business_id=$1
         UNION ALL SELECT 'financial_audit_events', COUNT(*)::text, MAX(created_at)::text FROM financial_audit_events WHERE business_id=$1
         UNION ALL SELECT 'financial_reconciliation_runs', COUNT(*)::text, MAX(created_at)::text FROM financial_reconciliation_runs WHERE business_id=$1
         UNION ALL SELECT 'report_snapshots', COUNT(*)::text, MAX(created_at)::text FROM report_snapshots WHERE business_id=$1
       ) coverage
      ORDER BY source`,
    [businessId],
  );
  return result.rows as Array<{ source: string; recordCount: string; latestRecordAt: string | null }>;
}

router.get(
  "/audit-reconciliation/runs",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      `SELECT id, method_version AS "methodVersion",
              status_snapshot AS "statusSnapshot",
              integrity_snapshot AS "integritySnapshot",
              created_at AS "createdAt"
         FROM financial_reconciliation_runs
        WHERE business_id=$1
        ORDER BY created_at DESC
        LIMIT 100`,
      [businessId],
    );
    return res.json({ runs: result.rows, limit: 100, immutable: true });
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
      const snapshot = await buildSnapshot(client, businessId);
      const sourceCoverage = await collectSourceCoverage(client, businessId);
      const canonicalEvidence = {
        reportType: "unified_operational_audit",
        businessScoped: true,
        methodVersion: snapshot.methodVersion,
        generatedAt: snapshot.generatedAt,
        statusByCurrency: snapshot.statusByCurrency,
        riskFlags: snapshot.riskFlags,
        safeguards: snapshot.safeguards,
        sourceCoverage,
      };
      const contentHash = createHash("sha256").update(JSON.stringify(canonicalEvidence)).digest("hex");
      const statusSnapshot = {
        methodVersion: snapshot.methodVersion,
        generatedAt: snapshot.generatedAt,
        byCurrency: snapshot.statusByCurrency,
      };
      const integritySnapshot = {
        generatedAt: snapshot.generatedAt,
        riskFlags: snapshot.riskFlags,
        safeguards: snapshot.safeguards,
        reportType: "unified_operational_audit",
        sourceCoverage,
        contentHash,
        provenance: {
          scope: "authenticated_business",
          range: "all currently retained source records",
          currencyPolicy: "separate ISO currency groups; no FX conversion",
          sourceRecordsModified: false,
        },
      };
      const inserted = await client.query(
        `INSERT INTO financial_reconciliation_runs
           (business_id, actor_user_id, method_version, status_snapshot, integrity_snapshot)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb)
         RETURNING id, method_version AS "methodVersion",
                   status_snapshot AS "statusSnapshot",
                   integrity_snapshot AS "integritySnapshot",
                   created_at AS "createdAt"`,
        [businessId, req.user!.id, METHOD_VERSION, JSON.stringify(statusSnapshot), JSON.stringify(integritySnapshot)],
      );
      const run = inserted.rows[0];
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1,$2,'reconciliation_run_created','reconciliation_run',$3,$4,NULL,$5::jsonb)`,
        [businessId, req.user!.id, run.id, "Created immutable unified operational audit report snapshot", JSON.stringify(run)],
      );
      await client.query("COMMIT");
      return res.status(201).json({ run, snapshot: { ...snapshot, reportType: "unified_operational_audit", sourceCoverage, contentHash }, sourceRecordsModified: false });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

router.get(
  "/audit-reconciliation/risk-flags",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const client = await pool.connect();
    try {
      const snapshot = await buildSnapshot(client, businessId);
      return res.json(snapshot);
    } finally {
      client.release();
    }
  },
);


/**
 * Export only the immutable audit evidence captured in a saved run. The
 * business scope is always derived from the authenticated session.
 */
router.get(
  "/audit-reconciliation/runs/:id/export/:format",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const actorUserId = req.user?.id;
    if (!actorUserId) { res.status(401).json({ error: "User session is required." }); return; }
    const idParam = req.params.id;
    const id = Array.isArray(idParam) ? idParam[0] : idParam;
    if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      res.status(400).json({ error: "Invalid audit report ID." }); return;
    }
    const format = req.params.format;
    if (format !== "pdf" && format !== "xlsx") {
      res.status(400).json({ error: "Format must be pdf or xlsx." }); return;
    }

    const stored = await pool.query(
      `SELECT id, method_version AS "methodVersion",
              status_snapshot AS "statusSnapshot",
              integrity_snapshot AS "integritySnapshot",
              created_at AS "createdAt"
         FROM financial_reconciliation_runs
        WHERE id=$1 AND business_id=$2
        LIMIT 1`,
      [id, businessId],
    );
    if (!stored.rows.length) { res.status(404).json({ error: "Audit report not found." }); return; }
    const run = stored.rows[0] as {
      id: string; methodVersion: string; createdAt: Date | string;
      statusSnapshot: { byCurrency?: Array<Record<string, unknown>> };
      integritySnapshot: {
        generatedAt?: string; riskFlags?: Array<Record<string, unknown>>;
        sourceCoverage?: Array<Record<string, unknown>>; contentHash?: string;
        safeguards?: Record<string, unknown>; provenance?: Record<string, unknown>;
      };
    };
    const generatedAt = new Date(run.createdAt).toISOString();
    const integrity = run.integritySnapshot ?? {};
    const statusRows = Array.isArray(run.statusSnapshot?.byCurrency) ? run.statusSnapshot.byCurrency : [];
    const flags = Array.isArray(integrity.riskFlags) ? integrity.riskFlags : [];
    const coverage = Array.isArray(integrity.sourceCoverage) ? integrity.sourceCoverage : [];
    const asCell = (value: unknown): string | number | null =>
      value === null || typeof value === "string" || typeof value === "number" ? value : String(value ?? "");
    const report: ReportExport = {
      title: "Kaira Africa Unified Operational Audit Report",
      generatedAt,
      filters: { startDate: "All retained records", endDate: "All retained records", timezone: "UTC", currency: "ALL" },
      summary: [
        "Scope: authenticated business; all currently retained source records.",
        "Method: " + run.methodVersion,
        "Evidence SHA-256: " + String(integrity.contentHash ?? "not recorded"),
        "Currency policy: separate ISO currency groups; no FX conversion.",
        "Source records are not modified by report generation or export.",
        "Source counts describe records visible to business-scoped source queries at snapshot time.",
        "Latest activity timestamps are source-recorded metadata, not proof of synchronization.",
        "Source counts do not prove completeness or reconciliation.",
        "Risk indicators are review prompts and statistical heuristics, not fraud findings or an audit opinion.",
      ],
      tables: [
        {
          name: "Reconciliation by currency",
          columns: ["Source", "Currency", "Status", "Records", "Total minor units", "Allocated minor units"],
          rows: statusRows.map(row => [
            asCell(row.source), asCell(row.currency), asCell(row.status),
            asCell(row.record_count), asCell(row.total_minor), asCell(row.allocated_minor),
          ]),
        },
        {
          name: "Risk indicators",
          columns: ["Code", "Severity", "Count", "Threshold", "Interpretation"],
          rows: flags.map(flag => [
            asCell(flag.code), asCell(flag.severity), asCell(flag.count),
            asCell(flag.threshold), asCell(flag.interpretation),
          ]),
        },
        {
          name: "Source coverage and freshness",
          columns: ["Source", "Record count observed at snapshot", "Latest recorded activity timestamp (not sync status)"],
          rows: coverage.map(source => [
            asCell(source.source), asCell(source.recordCount), asCell(source.latestRecordAt),
          ]),
        },
        {
          name: "Provenance and safeguards",
          columns: ["Property", "Value"],
          rows: [
            ...Object.entries(integrity.provenance ?? {}).map(([key, value]) => [key, asCell(value)]),
            ...Object.entries(integrity.safeguards ?? {}).map(([key, value]) => [key, asCell(value)]),
          ],
        },
      ],
      charts: [],
      recommendations: [
        "Review exceptions and unmatched records using the owner/admin reconciliation workflow.",
        "Interpret source counts and latest activity timestamps in the context of each source's expected update cadence; neither proves synchronization or completeness.",
        "Retain the evidence hash with this export when sharing it through an approved private channel.",
      ],
    };
    const output = format === "pdf" ? createPdfReport(report) : createXlsxReport(report);
    await db.insert(reportExportEvents).values({
      businessId, actorUserId, format, title: report.title,
      filters: { auditRunId: id, scope: "all_retained_records", timezone: "UTC", currency: "ALL", contentHash: integrity.contentHash ?? null },
      action: "generated_and_served",
    });
    const filename = "kaira-africa-unified-audit-" + id + "." + format;
    res.setHeader("Content-Type", format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="' + filename + '"');
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (integrity.contentHash) res.setHeader("X-Report-Snapshot-Hash", integrity.contentHash);
    return res.send(output);
  },
);

export default router;
