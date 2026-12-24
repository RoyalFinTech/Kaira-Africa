import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import { db, transactions, dailyLedgerEntries } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";
import { buildFinancialIntegrityReport } from "../repositories/financial-integrity";

const router: IRouter = Router();
const SCAN_LIMIT = 5000;

/** Read-only Phase 4 integrity indicators. Bounded scans; no financial writes. */
router.get(
  "/audit-reconciliation/integrity",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const [txRows, ledgerRows] = await Promise.all([
      db.select({
        id: transactions.id,
        reference: transactions.reference,
        amountMinor: sql<string>`${transactions.amountMinor}::text`,
        currency: transactions.currency,
        type: transactions.type,
        status: transactions.status,
        customerId: transactions.customerId,
        paymentMethod: transactions.paymentMethod,
        createdAt: transactions.createdAt,
      })
        .from(transactions)
        .where(eq(transactions.businessId, businessId))
        .orderBy(desc(transactions.createdAt))
        .limit(SCAN_LIMIT + 1),
      db.select({
        id: dailyLedgerEntries.id,
        amountMinor: sql<string>`${dailyLedgerEntries.amountMinor}::text`,
        currency: dailyLedgerEntries.currency,
        description: dailyLedgerEntries.description,
        entryType: dailyLedgerEntries.entryType,
        status: dailyLedgerEntries.status,
        createdAt: dailyLedgerEntries.createdAt,
      })
        .from(dailyLedgerEntries)
        .where(eq(dailyLedgerEntries.businessId, businessId))
        .orderBy(desc(dailyLedgerEntries.createdAt))
        .limit(SCAN_LIMIT + 1),
    ]);

    const transactionTruncated = txRows.length > SCAN_LIMIT;
    const ledgerTruncated = ledgerRows.length > SCAN_LIMIT;
    res.json(buildFinancialIntegrityReport(
      txRows.slice(0, SCAN_LIMIT),
      ledgerRows.slice(0, SCAN_LIMIT),
      { transactionTruncated, ledgerTruncated, scanLimit: SCAN_LIMIT },
    ));
  },
);

export default router;
