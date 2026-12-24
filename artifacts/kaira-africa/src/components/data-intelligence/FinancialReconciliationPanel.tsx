import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequestJson } from "@/lib/api-client";

type IntegrityReport = {
  generatedAt: string;
  transactionCount: number;
  ledgerEntryCount: number;
  transactionExceptionCount: number;
  ledgerExceptionCount: number;
  duplicatePaymentCandidates: Array<{
    candidateKey: string;
    currency: string;
    amountMinor: string;
    transactionType: string;
    paymentMethod: string;
    transactionIds: string[];
    references: string[];
    windowHours: 24;
    reviewOnly: true;
  }>;
  scanCoverage: {
    transactionRowsScanned: number;
    ledgerRowsScanned: number;
    transactionScanTruncated: boolean;
    ledgerScanTruncated: boolean;
    duplicateCandidatesTruncated: boolean;
  };
};
type StatusReport = {
  generatedAt: string;
  byCurrency: Array<{
    source: "transaction" | "ledger";
    currency: string;
    status: "matched" | "partially_matched" | "unmatched" | "exception";
    recordCount: string;
    totalMinor: string;
    allocatedMinor: string;
    outstandingMinor: string;
  }>;
  safeguards: {
    matchingRequiresExplicitLink: boolean;
    amountDateSimilarityCreatesNoMatch: boolean;
    currencyConversionApplied: boolean;
    financialSourceRecordsModified: boolean;
  };
};
type AvailableSources = {
  transactions: Array<{
    id: string; reference: string; amountMinor: string; remainingMinor: string;
    currency: string; type: string; createdAt: string;
  }>;
  ledgerEntries: Array<{
    id: string; description: string; amountMinor: string; remainingMinor: string;
    currency: string; entryType: string; createdAt: string;
  }>;
  coverage: { transactionRowsTruncated: boolean; ledgerRowsTruncated: boolean; limitPerSource: number };
};
type Link = {
  id: string; transactionId: string; transactionReference: string;
  ledgerEntryId: string; ledgerDescription: string; amountMinor: string;
  currency: string; reason: string; createdAt: string; reversedAt: string | null;
  reversalReason: string | null;
};
type Review = {
  id: string; candidateKey: string; transactionIds: string[];
  decision: "confirmed_duplicate" | "not_duplicate" | "needs_evidence";
  reason: string; reviewedAt: string;
};
type AuditEvent = {
  id: string; eventType: string; entityType: string; reason: string;
  createdAt: string; actorUserId: string;
};

function minorExponent(currency: string): number {
  if (["XOF", "XAF", "JPY", "KRW"].includes(currency)) return 0;
  if (["BHD", "KWD", "OMR", "JOD"].includes(currency)) return 3;
  return 2;
}

function formatMinor(value: string, currency: string): string {
  const exponent = minorExponent(currency);
  const integer = BigInt(value);
  const factor = 10n ** BigInt(exponent);
  const whole = integer / factor;
  const fraction = exponent ? (integer % factor).toString().padStart(exponent, "0") : "";
  return `${currency} ${whole.toLocaleString("en-US")}${fraction ? "." + fraction : ""}`;
}

function parseMajorAmount(value: string, currency: string): string | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const exponent = minorExponent(currency);
  const fraction = match[2] ?? "";
  if (fraction.length > exponent) return null;
  const factor = 10n ** BigInt(exponent);
  const minor = BigInt(match[1]) * factor + BigInt((fraction + "0".repeat(exponent)).slice(0, exponent) || "0");
  return minor > 0n ? minor.toString() : null;
}

function labelStatus(status: string) {
  return status.replaceAll("_", " ");
}

export function FinancialReconciliationPanel() {
  const queryClient = useQueryClient();
  const [transactionId, setTransactionId] = useState("");
  const [ledgerEntryId, setLedgerEntryId] = useState("");
  const [amount, setAmount] = useState("");
  const [linkReason, setLinkReason] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [reversalReason, setReversalReason] = useState("");
  const [formError, setFormError] = useState("");

  const integrity = useQuery({
    queryKey: ["financial-integrity-report"],
    queryFn: () => apiRequestJson<IntegrityReport>("/audit-reconciliation/integrity"),
    staleTime: 30_000,
  });
  const status = useQuery({
    queryKey: ["financial-reconciliation-status"],
    queryFn: () => apiRequestJson<StatusReport>("/audit-reconciliation/status"),
    staleTime: 30_000,
  });
  const sources = useQuery({
    queryKey: ["financial-reconciliation-sources"],
    queryFn: () => apiRequestJson<AvailableSources>("/audit-reconciliation/available-sources"),
    staleTime: 30_000,
  });
  const links = useQuery({
    queryKey: ["financial-reconciliation-links"],
    queryFn: () => apiRequestJson<{ links: Link[] }>("/audit-reconciliation/links"),
    staleTime: 30_000,
  });
  const reviews = useQuery({
    queryKey: ["financial-duplicate-reviews"],
    queryFn: () => apiRequestJson<{ reviews: Review[] }>("/audit-reconciliation/duplicate-reviews"),
    staleTime: 30_000,
  });
  const audit = useQuery({
    queryKey: ["financial-audit-events"],
    queryFn: () => apiRequestJson<{ events: AuditEvent[] }>("/audit-reconciliation/audit-events"),
    staleTime: 30_000,
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["financial-integrity-report"] }),
      queryClient.invalidateQueries({ queryKey: ["financial-reconciliation-status"] }),
      queryClient.invalidateQueries({ queryKey: ["financial-reconciliation-sources"] }),
      queryClient.invalidateQueries({ queryKey: ["financial-reconciliation-links"] }),
      queryClient.invalidateQueries({ queryKey: ["financial-duplicate-reviews"] }),
      queryClient.invalidateQueries({ queryKey: ["financial-audit-events"] }),
    ]);
  };

  const createLink = useMutation({
    mutationFn: (body: { transactionId: string; ledgerEntryId: string; amountMinor: string; reason: string }) =>
      apiRequestJson("/audit-reconciliation/links", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invalidateAll,
  });
  const reverseLink = useMutation({
    mutationFn: (body: { linkId: string; reason: string }) =>
      apiRequestJson(`/audit-reconciliation/links/${body.linkId}/reverse`, {
        method: "POST", body: JSON.stringify({ reason: body.reason }),
      }),
    onSuccess: invalidateAll,
  });
  const reviewCandidate = useMutation({
    mutationFn: (body: { transactionIds: string[]; decision: Review["decision"]; reason: string }) =>
      apiRequestJson("/audit-reconciliation/duplicate-reviews", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invalidateAll,
  });

  const selectedTransaction = sources.data?.transactions.find(row => row.id === transactionId);
  const selectedLedger = sources.data?.ledgerEntries.find(row => row.id === ledgerEntryId);
  const reviewByCandidate = useMemo(() => new Map(
    (reviews.data?.reviews ?? []).map(review => [review.candidateKey, review] as const),
  ), [reviews.data]);

  function submitLink() {
    setFormError("");
    if (!selectedTransaction || !selectedLedger) {
      setFormError("Select both a completed transaction and a ledger entry.");
      return;
    }
    if (selectedTransaction.currency !== selectedLedger.currency) {
      setFormError("The currencies do not match. Convert nothing here; select records in the same currency.");
      return;
    }
    if (linkReason.trim().length < 3) {
      setFormError("Enter a reason of at least 3 characters.");
      return;
    }
    const amountMinor = parseMajorAmount(amount, selectedTransaction.currency);
    if (!amountMinor) {
      setFormError("Enter a positive amount using the currency's supported decimal places.");
      return;
    }
    const requested = BigInt(amountMinor);
    if (requested > BigInt(selectedTransaction.remainingMinor) || requested > BigInt(selectedLedger.remainingMinor)) {
      setFormError("The link amount exceeds the remaining amount on one of the selected records.");
      return;
    }
    createLink.mutate({
      transactionId, ledgerEntryId, amountMinor, reason: linkReason.trim(),
    }, {
      onSuccess: () => {
        setAmount("");
        setLinkReason("");
        setFormError("");
      },
    });
  }

  const isLoading = integrity.isLoading || status.isLoading || sources.isLoading || links.isLoading || reviews.isLoading || audit.isLoading;
  const firstError = integrity.error || status.error || sources.error || links.error || reviews.error || audit.error;

  return (
    <section className="space-y-5" aria-labelledby="audit-reconciliation-heading">
      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Phase 4 · Audit and reconciliation</p>
            <h2 id="audit-reconciliation-heading" className="mt-1 text-xl font-bold">Financial integrity workspace</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Review data-quality exceptions, explicitly link source records, and keep a traceable history of every decision.
              Amount or date similarity never creates a reconciliation match.
            </p>
          </div>
          <button type="button" onClick={() => void invalidateAll()} className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">
            Refresh audit data
          </button>
        </div>
        {isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading financial integrity data…</p>}
        {firstError && <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{(firstError as Error).message || "Some audit data could not be loaded."}</p>}
      </div>

      {status.data && (
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><h3 className="font-semibold">Reconciliation status by currency</h3><p className="text-xs text-muted-foreground">Exact minor-unit totals. Transactions and ledger entries are reported separately.</p></div>
            <p className="text-xs text-muted-foreground">Updated {new Date(status.data.generatedAt).toLocaleString()}</p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead><tr className="border-b text-xs text-muted-foreground"><th className="px-2 py-2">Source</th><th className="px-2 py-2">Currency</th><th className="px-2 py-2">Status</th><th className="px-2 py-2 text-right">Records</th><th className="px-2 py-2 text-right">Total (minor)</th><th className="px-2 py-2 text-right">Allocated</th><th className="px-2 py-2 text-right">Outstanding</th></tr></thead>
              <tbody>
                {status.data.byCurrency.map((row, index) => (
                  <tr key={`${row.source}-${row.currency}-${row.status}-${index}`} className="border-b last:border-0">
                    <td className="px-2 py-2 capitalize">{row.source === "ledger" ? "Daily ledger" : "Transactions"}</td>
                    <td className="px-2 py-2 font-medium">{row.currency}</td>
                    <td className="px-2 py-2 capitalize">{labelStatus(row.status)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{Number(row.recordCount).toLocaleString()}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{row.totalMinor}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{row.allocatedMinor}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{row.outstandingMinor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Values are integer minor units, not major-unit currency values. No cross-currency totals or FX conversion are applied.</p>
        </div>
      )}

      {integrity.data && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Transaction exceptions</p><p className="mt-1 text-2xl font-bold tabular-nums">{integrity.data.transactionExceptionCount.toLocaleString()}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Ledger exceptions</p><p className="mt-1 text-2xl font-bold tabular-nums">{integrity.data.ledgerExceptionCount.toLocaleString()}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Duplicate candidates</p><p className="mt-1 text-2xl font-bold tabular-nums">{integrity.data.duplicatePaymentCandidates.length.toLocaleString()}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Records scanned</p><p className="mt-1 text-2xl font-bold tabular-nums">{(integrity.data.scanCoverage.transactionRowsScanned + integrity.data.scanCoverage.ledgerRowsScanned).toLocaleString()}</p></div>
        </div>
      )}

      <div className="rounded-2xl border bg-card p-5">
        <h3 className="font-semibold">Create an explicit reconciliation link</h3>
        <p className="mt-1 text-sm text-muted-foreground">Choose one completed transaction and one ledger entry in the same currency. Partial allocations are supported; over-allocation is blocked.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium">Completed transaction</span>
            <select value={transactionId} onChange={event => setTransactionId(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2">
              <option value="">Select transaction…</option>
              {(sources.data?.transactions ?? []).map(row => <option key={row.id} value={row.id}>{row.reference} · {formatMinor(row.remainingMinor, row.currency)} remaining</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm"><span className="font-medium">Daily ledger entry</span>
            <select value={ledgerEntryId} onChange={event => setLedgerEntryId(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2">
              <option value="">Select ledger entry…</option>
              {(sources.data?.ledgerEntries ?? []).map(row => <option key={row.id} value={row.id}>{row.description} · {formatMinor(row.remainingMinor, row.currency)} remaining</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm"><span className="font-medium">Link amount ({selectedTransaction?.currency ?? "currency units"})</span>
            <input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} placeholder="e.g. 250.00" className="w-full rounded-lg border bg-background px-3 py-2" />
            {selectedTransaction && <span className="block text-xs text-muted-foreground">Transaction remaining: {formatMinor(selectedTransaction.remainingMinor, selectedTransaction.currency)}</span>}
            {selectedLedger && <span className="block text-xs text-muted-foreground">Ledger remaining: {formatMinor(selectedLedger.remainingMinor, selectedLedger.currency)}</span>}
          </label>
          <label className="space-y-1 text-sm"><span className="font-medium">Reason / supporting reference</span>
            <input value={linkReason} onChange={event => setLinkReason(event.target.value)} placeholder="Explain why these records belong together" className="w-full rounded-lg border bg-background px-3 py-2" />
          </label>
        </div>
        {formError && <p role="alert" className="mt-3 text-sm text-destructive">{formError}</p>}
        {createLink.error && <p role="alert" className="mt-3 text-sm text-destructive">{(createLink.error as Error).message}</p>}
        <button type="button" onClick={submitLink} disabled={createLink.isPending} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {createLink.isPending ? "Saving link…" : "Create reviewed link"}
        </button>
        {sources.data?.coverage && (sources.data.coverage.transactionRowsTruncated || sources.data.coverage.ledgerRowsTruncated) && <p className="mt-3 text-xs text-muted-foreground">The selection list is limited to the newest {sources.data.coverage.limitPerSource} eligible records per source. Search or filter the source modules if a record is older.</p>}
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h3 className="font-semibold">Duplicate-payment candidates</h3>
        <p className="mt-1 text-sm text-muted-foreground">These are review candidates only. A human decision is required; the system never labels a pair as a confirmed duplicate automatically.</p>
        <label className="mt-3 block max-w-2xl space-y-1 text-sm"><span className="font-medium">Review reason</span>
          <input value={reviewReason} onChange={event => setReviewReason(event.target.value)} placeholder="Record the evidence or rationale for your decision" className="w-full rounded-lg border bg-background px-3 py-2" />
        </label>
        <div className="mt-4 space-y-3">
          {(integrity.data?.duplicatePaymentCandidates ?? []).map(candidate => {
            const review = reviewByCandidate.get(candidate.candidateKey);
            return <div key={candidate.candidateKey} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-medium">{candidate.references.join(" ↔ ")}</p><p className="mt-1 text-xs text-muted-foreground">{formatMinor(candidate.amountMinor, candidate.currency)} · {candidate.transactionType} · {candidate.paymentMethod} · within {candidate.windowHours} hours</p></div>
                {review && <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize">{labelStatus(review.decision)}</span>}
              </div>
              {review && <p className="mt-2 text-xs text-muted-foreground">Last reviewed: {new Date(review.reviewedAt).toLocaleString()} · {review.reason}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {(["confirmed_duplicate", "not_duplicate", "needs_evidence"] as const).map(decision => <button key={decision} type="button" disabled={reviewCandidate.isPending || reviewReason.trim().length < 3} onClick={() => reviewCandidate.mutate({ transactionIds: candidate.transactionIds, decision, reason: reviewReason.trim() })} className="rounded-lg border px-3 py-2 text-xs font-medium capitalize hover:bg-muted disabled:opacity-40">{labelStatus(decision)}</button>)}
              </div>
            </div>;
          })}
          {!integrity.data?.duplicatePaymentCandidates.length && <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">No duplicate-payment candidates were found in the current scan.</p>}
        </div>
        {reviewCandidate.error && <p role="alert" className="mt-3 text-sm text-destructive">{(reviewCandidate.error as Error).message}</p>}
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h3 className="font-semibold">Reconciliation link history</h3>
        <p className="mt-1 text-sm text-muted-foreground">Reversals preserve the original link and release its allocation. They never alter source transaction or ledger amounts.</p>
        <label className="mt-3 block max-w-2xl space-y-1 text-sm"><span className="font-medium">Reversal reason</span>
          <input value={reversalReason} onChange={event => setReversalReason(event.target.value)} placeholder="Explain why a link should be reversed" className="w-full rounded-lg border bg-background px-3 py-2" />
        </label>
        <div className="mt-4 space-y-2">
          {(links.data?.links ?? []).map(link => <div key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div className="min-w-0"><p className="font-medium">{link.transactionReference} ↔ {link.ledgerDescription}</p><p className="mt-1 text-xs text-muted-foreground">{formatMinor(link.amountMinor, link.currency)} · {link.reason}</p><p className="text-xs text-muted-foreground">{new Date(link.createdAt).toLocaleString()}{link.reversedAt ? ` · reversed ${new Date(link.reversedAt).toLocaleString()} — ${link.reversalReason ?? ""}` : ""}</p></div>
            {!link.reversedAt && <button type="button" disabled={reverseLink.isPending || reversalReason.trim().length < 3} onClick={() => reverseLink.mutate({ linkId: link.id, reason: reversalReason.trim() })} className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-40">Reverse link</button>}
          </div>)}
          {!links.data?.links.length && <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">No explicit reconciliation links have been recorded yet.</p>}
        </div>
        {reverseLink.error && <p role="alert" className="mt-3 text-sm text-destructive">{(reverseLink.error as Error).message}</p>}
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h3 className="font-semibold">Immutable financial audit history</h3>
        <p className="mt-1 text-sm text-muted-foreground">Each link creation, reversal and duplicate-candidate review records an actor, reason, timestamp and before/after evidence.</p>
        <div className="mt-3 space-y-2">
          {(audit.data?.events ?? []).slice(0, 12).map(event => <div key={event.id} className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-0">
            <div><p className="text-sm font-medium">{labelStatus(event.eventType)}</p><p className="text-xs text-muted-foreground">{event.reason}</p></div>
            <div className="text-right text-xs text-muted-foreground"><p>{new Date(event.createdAt).toLocaleString()}</p><p>Actor ID: {event.actorUserId}</p></div>
          </div>)}
          {!audit.data?.events.length && <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">No financial audit events have been recorded yet.</p>}
        </div>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Phase 4 is review-first. No automatic transaction-to-ledger matching, FX conversion, financial correction, write-off or source-record mutation is performed by this workspace.
      </p>
    </section>
  );
}
