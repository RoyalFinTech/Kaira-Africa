import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequestJson } from "@/lib/api-client";

type Flag = { code: string; severity: string; count: number; threshold: string; interpretation: string };
type Run = {
  id: string; methodVersion: string; createdAt: string;
  statusSnapshot: { byCurrency: Array<{ source: string; currency: string; status: string; record_count: string; total_minor: string; allocated_minor: string }> };
  integritySnapshot: { riskFlags: Flag[] };
};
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
  const cases = useQuery({
    queryKey: ["financial-review-cases"],
    queryFn: () => apiRequestJson<{ cases: ReviewCase[] }>("/audit-reconciliation/cases"),
    staleTime: 30_000,
  });
  const saveRun = useMutation({
    mutationFn: () => apiRequestJson("/audit-reconciliation/runs", { method: "POST", body: "{}" }),
    onSuccess: refresh,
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
  const busy = saveRun.isPending || changeStatus.isPending || resolve.isPending || addNote.isPending;

  return <section className="space-y-4" aria-labelledby="phase-four-controls-heading">
    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Phase 4 · Risk and evidence</p>
          <h2 id="phase-four-controls-heading" className="mt-1 text-xl font-bold">Risk indicators and audit snapshots</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Explainable rule-based prompts support investigation. They are not fraud findings. Saved runs preserve a point-in-time state.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => saveRun.mutate()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saveRun.isPending ? "Saving snapshot…" : "Save reconciliation snapshot"}</button>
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
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Saved reconciliation runs</h3><p className="text-sm text-muted-foreground">Immutable business-scoped snapshots with currency-separated totals and risk counts.</p></div><span className="text-xs text-muted-foreground">{runs.data?.runs.length ?? 0} recent</span></div>
      {runs.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Loading saved runs…</p> : runs.isError ? <p role="alert" className="mt-3 text-sm text-destructive">{(runs.error as Error).message}</p> : !runs.data?.runs.length ? <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">No snapshots saved yet. Save a run to preserve the current reconciliation state.</p> : <div className="mt-3 space-y-2">
        {runs.data.runs.map(run => <details key={run.id} className="rounded-lg border p-3">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{new Date(run.createdAt).toLocaleString()}</span><span className="text-xs text-muted-foreground">{run.methodVersion} · {run.id.slice(0, 8)}</span></summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{run.statusSnapshot.byCurrency.map((row, i) => <div key={i} className="rounded-md bg-muted/60 p-2 text-xs"><p className="font-semibold">{row.source} · {row.currency} · {row.status.replaceAll("_", " ")}</p><p>{row.record_count} records · total {row.total_minor} minor units · allocated {row.allocated_minor}</p></div>)}</div>
          <div className="mt-3 space-y-1">{run.integritySnapshot.riskFlags.map(flag => <p key={flag.code} className="text-xs">{flag.severity.toUpperCase()} · {flag.code.replaceAll("_", " ")}: {flag.count}</p>)}</div>
        </details>)}
      </div>}
    </div>

    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <h3 className="font-semibold">Financial exception cases</h3><p className="text-sm text-muted-foreground">Track evidence, review progress and approval. Resolving a case never changes transaction or ledger records.</p>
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
