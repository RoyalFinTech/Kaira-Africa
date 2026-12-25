import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequestJson } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type LedgerSale = {
  ledgerEntryId: string;
  description: string;
  recordedDate: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number | null;
  currency: string;
  amountMinor: string;
  movementId: string | null;
  quantityDelta: number | null;
  movementType: string | null;
  status: "linked" | "unlinked" | "exception";
};
type Movement = {
  movementId: string;
  productId: string;
  productName: string;
  sku: string;
  quantityDelta: number;
  reason: string | null;
  createdAt: string;
};
type Report = {
  summary: { linkedSales: number; unlinkedLedgerSales: number; unlinkedSaleMovements: number };
  ledgerSales: LedgerSale[];
  unlinkedSaleMovements: Movement[];
  note: string;
};

export function InventoryMovementReconciliationPanel() {
  const client = useQueryClient();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const report = useQuery({
    queryKey: ["inventory-movement-reconciliation"],
    queryFn: () => apiRequestJson<Report>("/audit-reconciliation/inventory-movements"),
    staleTime: 30_000,
  });
  const refresh = async () => client.invalidateQueries({ queryKey: ["inventory-movement-reconciliation"] });
  const link = useMutation({
    mutationFn: (body: { ledgerEntryId: string; movementId: string; reason: string }) =>
      apiRequestJson("/audit-reconciliation/inventory-movements/link", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async () => { setReason(""); setMessage("The reviewed source link was recorded. Stock and financial amounts were not changed."); await refresh(); },
  });
  const unlink = useMutation({
    mutationFn: (body: { movementId: string; reason: string }) =>
      apiRequestJson(`/audit-reconciliation/inventory-movements/${body.movementId}/unlink`, { method: "POST", body: JSON.stringify({ reason: body.reason }) }),
    onSuccess: async () => { setReason(""); setMessage("The source link was reversed and retained in the audit history. Stock was not changed."); await refresh(); },
  });

  function submitLink(row: LedgerSale) {
    setMessage("");
    const movementId = selected[row.ledgerEntryId];
    if (!movementId) { setMessage("Choose an inventory movement to review."); return; }
    if (reason.trim().length < 3) { setMessage("Enter a review reason of at least 3 characters."); return; }
    link.mutate({ ledgerEntryId: row.ledgerEntryId, movementId, reason: reason.trim() });
  }
  function submitUnlink(movementId: string) {
    setMessage("");
    if (reason.trim().length < 3) { setMessage("Enter a reversal reason of at least 3 characters."); return; }
    unlink.mutate({ movementId, reason: reason.trim() });
  }

  return (
    <section aria-labelledby="inventory-reconciliation-heading" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle id="inventory-reconciliation-heading">Transaction-to-inventory matching</CardTitle>
          <CardDescription>
            Review Daily Ledger sales against stock movements. General payment transactions do not carry product quantities, so reconcile those to the ledger first. Historical stock movements are never auto-matched.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {report.isLoading && <p className="text-sm text-muted-foreground">Loading inventory matching evidence…</p>}
          {report.isError && <p role="alert" className="text-sm text-destructive">{(report.error as Error).message || "Inventory matching evidence is unavailable."} Owner/admin access is required.</p>}
          {report.data && <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Linked ledger sales</p><p className="text-2xl font-semibold tabular-nums">{Number(report.data.summary.linkedSales).toLocaleString()}</p></div>
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Unlinked ledger sales</p><p className="text-2xl font-semibold tabular-nums">{Number(report.data.summary.unlinkedLedgerSales).toLocaleString()}</p></div>
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Unlinked stock movements</p><p className="text-2xl font-semibold tabular-nums">{Number(report.data.summary.unlinkedSaleMovements).toLocaleString()}</p></div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium" htmlFor="inventory-link-review-reason">Review / reversal reason</label>
              <input id="inventory-link-review-reason" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={reason} onChange={event => setReason(event.target.value)} placeholder="Describe the source evidence and decision" />
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold">Ledger sales requiring review</h3>
              {report.data.ledgerSales.filter(row => row.status === "unlinked").length === 0
                ? <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">No unlinked ledger sales are currently in the review window.</p>
                : report.data.ledgerSales.filter(row => row.status === "unlinked").map(row => {
                  const candidates = report.data!.unlinkedSaleMovements.filter(m => m.productId === row.productId && row.quantity !== null && m.quantityDelta === -row.quantity);
                  return <div key={row.ledgerEntryId} className="space-y-3 rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><p className="font-medium">{row.productName} · {row.sku}</p><p className="text-sm text-muted-foreground">{row.description}</p><p className="text-xs text-muted-foreground">{row.recordedDate} · Quantity {row.quantity ?? "not recorded"} · {row.currency}</p></div>
                      <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">{candidates.length > 1 ? "Ambiguous · review required" : "Unmatched · review required"}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                      <select aria-label={`Inventory movement for ${row.productName}`} className="h-10 min-w-0 rounded-md border bg-background px-3 text-sm" value={selected[row.ledgerEntryId] ?? ""} onChange={event => setSelected(current => ({ ...current, [row.ledgerEntryId]: event.target.value }))}>
                        <option value="">Select exact product and quantity movement</option>
                        {candidates.map(m => <option key={m.movementId} value={m.movementId}>{m.productName} · {m.sku} · {Math.abs(m.quantityDelta)} units · {new Date(m.createdAt).toLocaleString()}</option>)}
                      </select>
                      <Button size="sm" disabled={!candidates.length || link.isPending || reason.trim().length < 3} onClick={() => submitLink(row)}>Approve link</Button>
                    </div>
                    {!candidates.length && <p className="text-xs text-muted-foreground">No exact product-and-quantity candidate is available. Do not force a match; investigate the source records.</p>}
                  </div>;
                })}
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold">Already linked sales</h3>
              {report.data.ledgerSales.filter(row => row.status !== "unlinked").slice(0, 20).map(row => <div key={row.ledgerEntryId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <div><p className="text-sm font-medium">{row.productName} · {row.sku}</p><p className="text-xs text-muted-foreground">{row.recordedDate} · {row.quantity} units · {row.status === "exception" ? "Exception" : "Linked"} movement {row.movementId}</p></div>
                <Button size="sm" variant="outline" disabled={unlink.isPending || reason.trim().length < 3} onClick={() => submitUnlink(row.movementId!)}>Reverse link</Button>
              </div>)}
            </div>
            {report.data.unlinkedSaleMovements.length > 0 && <div className="space-y-2">
              <h3 className="font-semibold">Unlinked inventory sale movements</h3>
              {report.data.unlinkedSaleMovements.slice(0, 20).map(m => <div key={m.movementId} className="rounded-lg border p-3">
                <p className="text-sm font-medium">{m.productName} · {m.sku}</p>
                <p className="text-xs text-muted-foreground">{Math.abs(m.quantityDelta)} units · {new Date(m.createdAt).toLocaleString()} · {m.reason || "No movement note"}</p>
              </div>)}
              <p className="text-xs text-muted-foreground">Showing up to 20 of the latest {report.data.unlinkedSaleMovements.length} unlinked sale movements. They remain unchanged until an owner/admin reviews the evidence.</p>
            </div>}
            <p className="text-xs leading-5 text-muted-foreground">{report.data.note}</p>
          </>}
          {(message || link.isError || unlink.isError) && <p role="status" className="text-sm text-muted-foreground">{message || (link.error as Error | null)?.message || (unlink.error as Error | null)?.message}</p>}
          <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => void refresh()}>Refresh matching evidence</Button></div>
        </CardContent>
      </Card>
    </section>
  );
}
