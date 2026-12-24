export interface IntegrityTransaction {
  id: string; reference: string; amountMinor: number; currency: string;
  type: string; status: string; customerId: string | null;
  paymentMethod: string | null; createdAt: Date;
}
export interface IntegrityLedgerEntry {
  id: string; amountMinor: number; currency: string; description: string;
  entryType: string; status: string; createdAt: Date;
}
export interface IntegrityScanCoverage {
  transactionTruncated: boolean; ledgerTruncated: boolean; scanLimit: number;
}
const DAY_MS = 24 * 60 * 60 * 1000;
const CANDIDATE_LIMIT = 500;

export function buildFinancialIntegrityReport(
  txRows: IntegrityTransaction[],
  ledgerRows: IntegrityLedgerEntry[],
  coverage: IntegrityScanCoverage = {
    transactionTruncated: false, ledgerTruncated: false, scanLimit: Number.MAX_SAFE_INTEGER,
  },
) {
  const transactionTotals = new Map<string, bigint>();
  const ledgerTotals = new Map<string, bigint>();
  for (const row of txRows) {
    transactionTotals.set(row.currency, (transactionTotals.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  }
  for (const row of ledgerRows) {
    ledgerTotals.set(row.currency, (ledgerTotals.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  }

  const transactionExceptions = txRows.filter(row => row.amountMinor <= 0 || !row.reference.trim());
  const ledgerExceptions = ledgerRows.filter(row => row.amountMinor <= 0 || !row.description.trim());
  const groups = new Map<string, IntegrityTransaction[]>();
  for (const row of txRows) {
    if (row.status !== "completed" || !row.customerId || !row.paymentMethod || row.amountMinor <= 0) continue;
    const key = [row.customerId, row.currency, row.amountMinor, row.type, row.paymentMethod].join("|");
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }

  const duplicatePaymentCandidates: Array<{
    candidateKey: string; currency: string; amountMinor: string; transactionType: string;
    paymentMethod: string; transactionIds: string[]; references: string[];
    windowHours: 24; reviewOnly: true;
  }> = [];
  let candidateResultsTruncated = false;
  for (const [groupKey, rows] of groups) {
    const sorted = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const [customerId, currency, amountMinor, transactionType, paymentMethod] = groupKey.split("|");
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[j].createdAt.getTime() - sorted[i].createdAt.getTime() > DAY_MS) break;
        if (duplicatePaymentCandidates.length >= CANDIDATE_LIMIT) {
          candidateResultsTruncated = true;
          break;
        }
        const ids = [sorted[i].id, sorted[j].id];
        duplicatePaymentCandidates.push({
          candidateKey: [customerId, currency, amountMinor, transactionType, paymentMethod, ...[...ids].sort()].join("|"),
          currency, amountMinor, transactionType, paymentMethod,
          transactionIds: ids,
          references: [sorted[i].reference, sorted[j].reference],
          windowHours: 24,
          reviewOnly: true,
        });
      }
      if (candidateResultsTruncated) break;
    }
    if (candidateResultsTruncated) break;
  }

  return {
    generatedAt: new Date().toISOString(),
    mode: "read_only" as const,
    reconciliationStatus: "not_linked" as const,
    scanCoverage: {
      scanLimitPerSource: coverage.scanLimit,
      transactionRowsScanned: txRows.length,
      ledgerRowsScanned: ledgerRows.length,
      transactionScanTruncated: coverage.transactionTruncated,
      ledgerScanTruncated: coverage.ledgerTruncated,
      totalsAreComplete: !coverage.transactionTruncated && !coverage.ledgerTruncated,
      duplicateCandidateLimit: CANDIDATE_LIMIT,
      duplicateCandidatesTruncated: candidateResultsTruncated,
    },
    transactionCount: txRows.length,
    ledgerEntryCount: ledgerRows.length,
    transactionTotalsByCurrency: [...transactionTotals].sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, amountMinor]) => ({ currency, amountMinor: amountMinor.toString() })),
    ledgerTotalsByCurrency: [...ledgerTotals].sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, amountMinor]) => ({ currency, amountMinor: amountMinor.toString() })),
    transactionExceptionCount: transactionExceptions.length,
    ledgerExceptionCount: ledgerExceptions.length,
    duplicatePaymentCandidates,
    safeguards: {
      duplicateRule: "Completed transactions with the same customer, currency, exact minor-unit amount, type and payment method within a 24-hour pairwise window.",
      duplicateCandidatesAreNotConfirmed: true,
      amountAndDateAloneNeverCreateAMatch: true,
      transactionToLedgerMatchingEnabled: false,
      financialRecordsModified: false,
      nextRequirement: "An explicit reviewed transaction-to-ledger link is required before reconciliation statuses can be trusted.",
    },
  };
}
