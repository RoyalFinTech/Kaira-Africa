export interface IntegrityTransaction {
  id: string; reference: string; amountMinor: string | number; currency: string;
  type: string; status: string; customerId: string | null;
  paymentMethod: string | null; createdAt: Date;
}
export interface IntegrityLedgerEntry {
  id: string; amountMinor: string | number; currency: string; description: string;
  entryType: string; status: string; createdAt: Date;
}
export interface IntegrityScanCoverage {
  transactionTruncated: boolean; ledgerTruncated: boolean; scanLimit: number;
  riskFlagsTruncated?: boolean;
}
export interface FinancialRiskFlag {
  id: string;
  flagType: "extreme_amount_outlier" | "high_frequency_customer" | "future_dated_transaction";
  severity: "medium" | "high";
  sourceType: "transaction";
  sourceIds: string[];
  references: string[];
  customerId?: string;
  currency: string;
  amountMinor?: string;
  reason: string;
  ruleVersion: "phase4-risk-1";
  reviewOnly: true;
}
const DAY_MS = 24 * 60 * 60 * 1000;
const CANDIDATE_LIMIT = 500;

export function buildFinancialIntegrityReport(
  txRows: IntegrityTransaction[],
  ledgerRows: IntegrityLedgerEntry[],
  coverage: IntegrityScanCoverage = {
    transactionTruncated: false, ledgerTruncated: false, scanLimit: Number.MAX_SAFE_INTEGER,
  },
  now = new Date(),
) {
  const transactionTotals = new Map<string, bigint>();
  const ledgerTotals = new Map<string, bigint>();
  for (const row of txRows) {
    transactionTotals.set(row.currency, (transactionTotals.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  }
  for (const row of ledgerRows) {
    ledgerTotals.set(row.currency, (ledgerTotals.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  }

  const transactionExceptions = txRows.filter(row => BigInt(row.amountMinor) <= 0n || !row.reference.trim());
  const ledgerExceptions = ledgerRows.filter(row => BigInt(row.amountMinor) <= 0n || !row.description.trim());
  const groups = new Map<string, IntegrityTransaction[]>();
  for (const row of txRows) {
    if (row.status !== "completed" || !row.customerId || !row.paymentMethod || BigInt(row.amountMinor) <= 0n) continue;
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


  const riskFlags: FinancialRiskFlag[] = [];
  const completedPositive = txRows.filter(row =>
    row.status === "completed" && BigInt(row.amountMinor) > 0n,
  );

  const amountGroups = new Map<string, IntegrityTransaction[]>();
  for (const row of completedPositive) {
    const key = `${row.currency}|${row.type}`;
    const group = amountGroups.get(key) ?? [];
    group.push(row);
    amountGroups.set(key, group);
  }
  for (const group of amountGroups.values()) {
    if (group.length < 8) continue;
    const amounts = group.map(row => BigInt(row.amountMinor)).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    const q1 = amounts[Math.floor((amounts.length - 1) * 0.25)];
    const q3 = amounts[Math.floor((amounts.length - 1) * 0.75)];
    const upperFence = q3 + 3n * (q3 - q1);
    for (const row of group) {
      const amount = BigInt(row.amountMinor);
      if (amount <= upperFence) continue;
      riskFlags.push({
        id: `extreme_amount_outlier|${row.id}`,
        flagType: "extreme_amount_outlier",
        severity: "high",
        sourceType: "transaction",
        sourceIds: [row.id],
        references: [row.reference ?? ""],
        currency: row.currency,
        amountMinor: amount.toString(),
        reason: `Amount exceeds the 3×IQR review fence for completed ${row.type} transactions in ${row.currency}; this is a review signal, not a fraud finding.`,
        ruleVersion: "phase4-risk-1",
        reviewOnly: true,
      });
    }
  }

  const frequencyGroups = new Map<string, IntegrityTransaction[]>();
  for (const row of completedPositive) {
    if (!row.customerId) continue;
    const key = `${row.customerId}|${row.currency}`;
    const group = frequencyGroups.get(key) ?? [];
    group.push(row);
    frequencyGroups.set(key, group);
  }
  for (const group of frequencyGroups.values()) {
    const ordered = [...group].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let start = 0;
    for (let end = 0; end < ordered.length; end++) {
      while (ordered[end].createdAt.getTime() - ordered[start].createdAt.getTime() > 60 * 60 * 1000) start++;
      if (end - start + 1 < 5) continue;
      const windowRows = ordered.slice(start, end + 1);
      const ids = windowRows.map(row => row.id).sort();
      riskFlags.push({
        id: `high_frequency_customer|${ids.join("|")}`,
        flagType: "high_frequency_customer",
        severity: "high",
        sourceType: "transaction",
        sourceIds: ids,
        references: windowRows.map(row => row.reference ?? ""),
        customerId: windowRows[0].customerId!,
        currency: windowRows[0].currency,
        reason: `${windowRows.length} completed transactions for one customer occurred within a rolling 60-minute window in ${windowRows[0].currency}; review context before drawing conclusions.`,
        ruleVersion: "phase4-risk-1",
        reviewOnly: true,
      });
      break;
    }
  }

  const futureCutoff = now.getTime() + 5 * 60 * 1000;
  for (const row of txRows) {
    if (row.createdAt.getTime() <= futureCutoff) continue;
    riskFlags.push({
      id: `future_dated_transaction|${row.id}`,
      flagType: "future_dated_transaction",
      severity: "medium",
      sourceType: "transaction",
      sourceIds: [row.id],
      references: [row.reference ?? ""],
      currency: row.currency,
      amountMinor: BigInt(row.amountMinor).toString(),
      reason: "Transaction creation timestamp is more than five minutes in the future; verify source clock and record provenance.",
      ruleVersion: "phase4-risk-1",
      reviewOnly: true,
    });
  }

  riskFlags.sort((a, b) =>
    (a.severity === "high" ? 0 : 1) - (b.severity === "high" ? 0 : 1) ||
    a.flagType.localeCompare(b.flagType) || a.id.localeCompare(b.id),
  );
  const riskFlagLimit = 500;
  const riskFlagsTruncated = riskFlags.length > riskFlagLimit;
  const limitedRiskFlags = riskFlags.slice(0, riskFlagLimit);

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
      riskFlagLimit: 500,
      riskFlagsTruncated,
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
    riskFlags: limitedRiskFlags,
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
