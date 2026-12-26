import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getInventoryMovements, recordInventoryMovement, type InventoryProduct } from "@/lib/platform-api";

function today() { return new Date().toISOString().slice(0, 10); }
const labels: Record<string, string> = {
  initial: "Opening stock", purchase: "Stock received", return: "Customer return",
  sale: "Sold", damaged: "Damaged", expired: "Expired", lost: "Lost",
  adjustment: "Stock adjustment", adjustment_in: "Adjustment increase", adjustment_out: "Adjustment decrease",
};

export function InventoryMovementsDialog({ product, onClose }: { product: InventoryProduct | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [type, setType] = useState<"purchase" | "return" | "damaged" | "expired" | "lost" | "adjustment_in" | "adjustment_out">("damaged");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [recordedDate, setRecordedDate] = useState(today());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const movements = useQuery({
    queryKey: ["inventory-movements", product?.id],
    queryFn: () => getInventoryMovements(product!.id),
    enabled: Boolean(product),
  });
  if (!product) return null;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setNotice(null);
    const count = Number(quantity);
    if (!Number.isSafeInteger(count) || count <= 0) { setError("Enter a whole quantity greater than zero."); return; }
    if (["damaged", "expired", "lost", "adjustment_in", "adjustment_out"].includes(type) && !reason.trim()) {
      setError("Add a short reason for this stock movement."); return;
    }
    setSaving(true);
    try {
      await recordInventoryMovement(product.id, { type, quantity: count, reason: reason.trim() || undefined, recordedDate });
      setNotice("Stock movement recorded. The product quantity and movement history have been updated.");
      setQuantity("1"); setReason("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["inventory-products"] }),
        qc.invalidateQueries({ queryKey: ["inventory-movements", product.id] }),
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record this stock movement.");
    } finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Inventory stock history">
    <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-background p-5 shadow-2xl sm:rounded-2xl">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Stock history · {product.name}</h2><p className="text-sm text-muted-foreground">Current quantity: {product.quantity} {product.unit}</p></div><Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button></div>
      <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">Sales already recorded through Daily Ledger appear in this history automatically. Record sales there so the selling amount and stock reduction remain linked. Use this form for purchases, returns, damage, expiry, loss and corrections.</div>
      <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-3 rounded-xl border p-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">Movement type<select className="h-10 w-full rounded-md border bg-background px-3" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="purchase">Stock received / purchase</option><option value="return">Customer return</option><option value="damaged">Damaged stock</option><option value="expired">Expired stock</option><option value="lost">Lost / missing stock</option><option value="adjustment_in">Correction: increase stock</option><option value="adjustment_out">Correction: decrease stock</option>
        </select></label>
        <label className="space-y-1 text-sm">Quantity<Input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
        <label className="space-y-1 text-sm">Movement date<Input type="date" value={recordedDate} onChange={(e) => setRecordedDate(e.target.value)} required /></label>
        <label className="space-y-1 text-sm sm:col-span-2">Reason / note {["damaged", "expired", "lost", "adjustment_in", "adjustment_out"].includes(type) ? "(required)" : "(optional)"}<Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. 3 cartons expired during storage" maxLength={200} /></label>
        {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
        {notice && <p className="text-sm text-emerald-700 sm:col-span-2">{notice}</p>}
        <Button type="submit" className="sm:col-span-2" disabled={saving}>{saving ? "Saving movement…" : "Record stock movement"}</Button>
      </form>
      <div className="mt-5"><h3 className="mb-2 text-sm font-semibold">Movement history</h3>
        {movements.isLoading ? <p className="text-sm text-muted-foreground">Loading stock history…</p> : movements.isError ? <p className="text-sm text-destructive">Could not load movement history.</p> : movements.data?.length ? <div className="space-y-2">{movements.data.map((movement) => <div key={movement.id} className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{labels[movement.type] || movement.type}</Badge><span className="text-xs text-muted-foreground">{movement.recordedAt.slice(0, 10)}</span></div>{movement.reason && <p className="mt-1 break-words text-xs text-muted-foreground">{movement.reason}</p>}{movement.dailyLedgerEntryId && <p className="mt-1 text-xs text-muted-foreground">Linked ledger sale</p>}</div><p className={movement.quantityDelta < 0 ? "font-semibold text-destructive" : "font-semibold text-emerald-700"}>{movement.quantityDelta > 0 ? "+" : ""}{movement.quantityDelta} {product.unit}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No stock movements have been recorded yet.</p>}
      </div>
    </div>
  </div>;
}
