import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequestBlob, apiRequestJson } from "@/lib/api-client";

type Flag = { code: string; severity: string; count: number; threshold: string; interpretation: string };
type Run = {
  id: string; methodVersion: string; createdAt: string;
  statusSnapshot: { byCurrency: Array<{ source: string; currency: string; status: string; record_count: string; total_minor: string; allocated_minor: string }> };
  integritySnapshot: { riskFlags: Flag[]; sourceCoverage?: Array<{ source: string; recordCount: string; latestRecordAt: string | null }>; contentHash?: string; reportType?: string };
};
type SourceOption = { id: string; label: string };
type ReviewCase = {
  id: string; caseType: string; severity: string; status: string; title: string;
  description: string; sourceRefs: Array<{ id: string; sourceType: string }>;
  assignedTo: string | null; createdAt: string; resolutionReason: string | null;
};

const severityStyle: Record<string, string> = {
  low: "border-slate-300 text-slate-700 dark:text-slate-300",
  medium: "border-amber-400/50 text-amber-700 dark:text-amber-300",
  high: "border-orange-500/50 text-orange-700 dark:text-orange-300",
  critical: "border-destructive/50 text-destructive",
};

export function FinancialPhaseFourControls() {
  const cache = useQueryClient();
  const [note, setNote] = useState("");
  const [exportingRun, setExportingRun] = useState<string | null>(null);
  const [exportError, setExportError] = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [caseDescription, setCaseDescription] = useState("");
  const [caseType, setCaseType] = useState("transaction_integrity");
  const [caseSeverity, setCaseSeverity] = useState("medium");
  const [caseSourceIds, setCaseSourceIds] = useState<string[]>([]);
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["financial-reconciliation-risk-flags"] }),
      cache.invalidateQueries({ queryKey: ["financial-reconciliation-runs"] }),
      cache.invalidateQueries({ queryKey: ["financial-review-cases"] }),
      cache.invalidateQueries({ queryKey: ["financial-audit-events"] }),
    ]);
  };
  const risk = useQuery({
    queryKey: ["financial-reconciliation-risk-flags"],
    queryFn: () => apiRequestJson<{ methodVersion: string; generatedAt: string; riskFlags: Flag[] }>("/audit-reconciliation/risk-flags"),
    staleTime: 30_000,
  });
  const runs = useQuery({
    queryKey: ["financial-reconciliation-runs"],
    queryFn: () => apiRequestJson<{ runs: Run[] }>("/audit-reconciliation/runs"),
    staleTime: 30_000,
  });
  const sources = useQuery({
    queryKey: ["financial-review-case-sources"],
    queryFn: async () => {
      const data = await apiRequestJson<{ transactions: Array<{ id: string; reference: string; amountMinor: string; currency: string }>; ledgerEntries: Array<{ id: string; description: string; amountMinor: string; currency: string }> }>("/audit-reconciliation/available-sources");
      return [
        ...data.transactions.map(row => ({ id: row.id, label: `Transaction · ${row.reference} · ${row.currency} ${row.amountMinor} minor` })),
        ...data.ledgerEntries.map(row => ({ id: row.id, label: `Ledger · ${row.description} · ${row.currency} ${row.amountMinor} minor` })),
      ] as SourceOption[];
    },
    staleTime: 30_000,
  });
  const cases = useQuery({
    queryKey: ["financial-review-cases"],
    queryFn: () => apiRequestJson<{ cases: ReviewCase[] }>("/audit-reconciliation/cases"),
    staleTime: 30_000,
  });
  const saveRun = useMutation({
    mutationFn: () => apiRequestJson("/audit-reconciliation/runs", { method: "POST", body: "{}" }),
    onSuccess: refresh,
  });
  const createCase = useMutation({
    mutationFn: () => apiRequestJson("/audit-reconciliation/cases", { method: "POST", body: JSON.stringify({ caseType, severity: caseSeverity, title: caseTitle.trim(), description: caseDescription.trim(), sourceIds: caseSourceIds }) }),
    onSuccess: async () => { setCaseTitle(""); setCaseDescription(""); setCaseSourceIds([]); await refresh(); },
  });
  const changeStatus = useMutation({
    mutationFn: (v: { id: string; status: "in_review" | "pending_approval" }) =>
      apiRequestJson(`/audit-reconciliation/cases/${v.id}`, { method: "PATCH", body: JSON.stringify({ status: v.status }) }),
    onSuccess: refresh,
  });
  const resolve = useMutation({
    mutationFn: (v: { id: string; decision: "resolved" | "dismissed"; reason: string }) =>
      apiRequestJson(`/audit-reconciliation/cases/${v.id}/resolve`, { method: "POST", body: JSON.stringify({ decision: v.decision, reason: v.reason }) }),
    onSuccess: refresh,
  });
  const addNote = useMutation({
    mutationFn: (v: { id: string; comment: string }) =>
      apiRequestJson(`/audit-reconciliation/cases/${v.id}/comments`, { method: "POST", body: JSON.stringify({ comment: v.comment, evidence: [] }) }),
    onSuccess: async () => { setNote(""); await refresh(); },
  });
  const busy = saveRun.isPending || createCase.isPending || changeStatus.isPending || resolve.isPending || addNote.isPending;
  async function downloadAuditExport(runId: string, format: "pdf" | "xlsx") {
    setExportingRun(runId);
    setExportError("");
    try {
      const blob = await apiRequestBlob(`/audit-reconciliation/runs/${runId}/export/${format}`);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `kaira-africa-unified-audit-${runId}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Could not export this audit report.");
    } finally {
      setExportingRun(null);
    }
  }

  return <section className="space-y-4" aria-labelledby="phase-four-controls-heading">
    {exportError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{exportError}</p>}
    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Phase 4 · Risk and evidence</p>
          <h2 id="phase-four-controls-heading" className="mt-1 text-xl font-bold">Unified audit report</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">A business-scoped, immutable evidence pack covering financial matching, data quality, CRM, inventory, savings, investments, reviewer activity and prior report snapshots. Indicators are review prompts, not fraud findings.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => saveRun.mutate()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saveRun.isPending ? "Generating audit report…" : "Generate unified audit report"}</button>
      </div>
      {(risk.error || saveRun.error) && <p role="alert" className="mt-3 text-sm text-destructive">{((risk.error || saveRun.error) as Error).message}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(risk.data?.riskFlags ?? []).map(flag => <article key={flag.code} className="rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium capitalize text-muted-foreground">{flag.code.replaceAll("_", " ")}</span><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${severityStyle[flag.severity] ?? ""}`}>{flag.severity}</span></div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{flag.count.toLocaleString()}</p>
          <p className="mt-1 text-xs text-muted-foreground">{flag.threshold}</p>
          <p className="mt-2 text-xs leading-5">{flag.interpretation}</p>
        </article>)}
      </div>
      {risk.data && <p className="mt-3 text-xs text-muted-foreground">Method {risk.data.methodVersion} · Updated {new Date(risk.data.generatedAt).toLocaleString()} · Heuristic indicators only; no source records are modified.</p>}
    </div>

    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Saved unified audit reports</h3><p className="text-sm text-muted-foreground">Each report records currency-separated financial status, source record counts and latest activity timestamps, review indicators, methodology and a SHA-256 evidence hash.</p></div><span className="text-xs text-muted-foreground">{runs.data?.runs.length ?? 0} recent</span></div>
      {runs.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Loading saved runs…</p> : runs.isError ? <p role="alert" className="mt-3 text-sm text-destructive">{(runs.error as Error).message}</p> : !runs.data?.runs.length ? <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">No snapshots saved yet. Generate a report to preserve the current business-wide audit evidence.</p> : <div className="mt-3 space-y-2">
        {runs.data.runs.map(run => <details key={run.id} className="rounded-lg border p-3">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{new Date(run.createdAt).toLocaleString()}</span><span className="text-xs text-muted-foreground">{run.methodVersion} · {run.id.slice(0, 8)}</span></summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{run.statusSnapshot.byCurrency.map((row, i) => <div key={i} className="rounded-md bg-muted/60 p-2 text-xs"><p className="font-semibold">{row.source} · {row.currency} · {row.status.replaceAll("_", " ")}</p><p>{row.record_count} records · total {row.total_minor} minor units · allocated {row.allocated_minor}</p></div>)}</div>
          <div className="mt-3 space-y-1">{run.integritySnapshot.riskFlags.map(flag => <p key={flag.code} className="text-xs">{flag.severity.toUpperCase()} · {flag.code.replaceAll("_", " ")}: {flag.count}</p>)}</div>
          {run.integritySnapshot.sourceCoverage && <div className="mt-3"><p className="mb-1 text-xs font-semibold">Source coverage captured with this snapshot</p><p className="mb-2 text-xs text-muted-foreground">Snapshot captured {new Date(run.createdAt).toLocaleString()}. Counts describe records visible to the business-scoped source queries at that time. Latest activity is the timestamp recorded by each source; it is not a synchronization indicator and does not prove completeness or reconciliation.</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{run.integritySnapshot.sourceCoverage.map(source => <div key={source.source} className="rounded-md border p-2 text-xs"><p className="font-semibold">{source.source.replaceAll("_", " ")}</p><p>{Number(source.recordCount).toLocaleString()} records observed</p><p className="text-muted-foreground">Latest recorded activity: {source.latestRecordAt ? new Date(source.latestRecordAt).toLocaleString() : "No activity timestamp recorded"}</p></div>)}</div></div>}
          {run.integritySnapshot.contentHash && <p className="mt-3 break-all rounded-md bg-muted p-2 font-mono text-[10px]">SHA-256 · {run.integritySnapshot.contentHash}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={exportingRun !== null || busy} onClick={() => void downloadAuditExport(run.id, "pdf")} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{exportingRun === run.id ? "Preparing export…" : "Export PDF"}</button>
            <button type="button" disabled={exportingRun !== null || busy} onClick={() => void downloadAuditExport(run.id, "xlsx")} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{exportingRun === run.id ? "Preparing export…" : "Export Excel"}</button>
          </div>
        </details>)}
      </div>}
    </div>

    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <h3 className="font-semibold">Financial exception cases</h3><p className="text-sm text-muted-foreground">Track evidence, review progress and approval. Resolving a case never changes transaction or ledger records.</p>
      <div className="mt-4 rounded-xl border bg-muted/20 p-4">
        <h4 className="text-sm font-semibold">Open a financial exception case</h4>
        <p className="mt-1 text-xs text-muted-foreground">Select source records from this business. The API revalidates source type and duplicate rules before saving.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">Case type<select value={caseType} onChange={event => setCaseType(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2 text-sm"><option value="transaction_integrity">Transaction integrity</option><option value="ledger_integrity">Ledger integrity</option><option value="duplicate_candidate">Duplicate payment candidate</option><option value="reconciliation_difference">Reconciliation difference</option><option value="risk_flag">Risk flag</option></select></label>
          <label className="space-y-1 text-xs font-medium">Severity<select value={caseSeverity} onChange={event => setCaseSeverity(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
          <label className="space-y-1 text-xs font-medium md:col-span-2">Source records<select multiple size={5} value={caseSourceIds} onChange={event => setCaseSourceIds(Array.from(event.target.selectedOptions).map(option => option.value).slice(0, 10))} className="w-full rounded-lg border bg-background px-3 py-2 text-sm">{(sources.data ?? []).map(source => <option key={source.id} value={source.id}>{source.label}</option>)}</select><span className="block font-normal text-muted-foreground">Select 1–10 records. Hold Ctrl (desktop) or use your device selection controls for multiple records. {caseSourceIds.length}/10 selected.</span></label>
          <label className="space-y-1 text-xs font-medium md:col-span-2">Case title<input value={caseTitle} onChange={event => setCaseTitle(event.target.value)} maxLength={200} className="w-full rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Describe the exception briefly" /></label>
          <label className="space-y-1 text-xs font-medium md:col-span-2">Description<textarea value={caseDescription} onChange={event => setCaseDescription(event.target.value)} maxLength={4000} rows={3} className="w-full rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Explain what needs investigation and why" /></label>
        </div>
        <button type="button" disabled={busy || caseTitle.trim().length < 3 || caseDescription.trim().length < 3 || caseSourceIds.length === 0} onClick={() => createCase.mutate()} className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{createCase.isPending ? "Opening case…" : "Open exception case"}</button>
        {createCase.error && <p role="alert" className="mt-2 text-sm text-destructive">{(createCase.error as Error).message}</p>}
      </div>
      {cases.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Loading cases…</p> : cases.isError ? <p role="alert" className="mt-3 text-sm text-destructive">{(cases.error as Error).message}</p> : !cases.data?.cases.length ? <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">No exception cases have been opened for this business.</p> : <div className="mt-3 space-y-3">
        {cases.data.cases.map(item => <article key={item.id} className="rounded-xl border p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{item.caseType.replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleString()}</p></div><div className="flex gap-2"><span className={`rounded-full border px-2 py-1 text-[10px] font-semibold uppercase ${severityStyle[item.severity] ?? ""}`}>{item.severity}</span><span className="rounded-full bg-muted px-2 py-1 text-[10px] font-semibold uppercase">{item.status.replaceAll("_", " ")}</span></div></div>
          <p className="mt-2 text-sm">{item.description}</p><p className="mt-2 text-xs text-muted-foreground">{item.sourceRefs.length} source records · {item.assignedTo ? "Assigned" : "Unassigned"}</p>
          {item.resolutionReason && <p className="mt-2 rounded-md bg-muted p-2 text-xs">Decision: {item.resolutionReason}</p>}
          {item.status === "open" && <button type="button" disabled={busy} onClick={() => changeStatus.mutate({ id: item.id, status: "in_review" })} className="mt-3 rounded-lg border px-3 py-2 text-xs font-medium">Start review</button>}
          {item.status === "in_review" && <button type="button" disabled={busy} onClick={() => changeStatus.mutate({ id: item.id, status: "pending_approval" })} className="mt-3 rounded-lg border px-3 py-2 text-xs font-medium">Submit for approval</button>}
          {item.status === "pending_approval" && <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => { const reason = window.prompt("Enter the reviewer decision reason:"); if (reason?.trim()) resolve.mutate({ id: item.id, decision: "resolved", reason: reason.trim() }); }} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Approve & resolve</button>
            <button type="button" disabled={busy} onClick={() => { const reason = window.prompt("Enter the dismissal reason:"); if (reason?.trim()) resolve.mutate({ id: item.id, decision: "dismissed", reason: reason.trim() }); }} className="rounded-lg border px-3 py-2 text-xs font-medium">Dismiss</button>
          </div>}
          {!["resolved", "dismissed"].includes(item.status) && <div className="mt-3 flex flex-col gap-2 sm:flex-row"><input value={note} onChange={event => setNote(event.target.value)} maxLength={4000} placeholder="Add a case note or evidence summary" className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm" /><button type="button" disabled={busy || !note.trim()} onClick={() => addNote.mutate({ id: item.id, comment: note.trim() })} className="rounded-lg border px-3 py-2 text-xs font-medium">Add note</button></div>}
        </article>)}
      </div>}
      {(changeStatus.error || resolve.error || addNote.error) && <p role="alert" className="mt-3 text-sm text-destructive">{((changeStatus.error || resolve.error || addNote.error) as Error).message}</p>}
    </div>
  </section>;
}
