import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileSpreadsheet, FileUp, Loader2, ShieldCheck, Upload, XCircle } from "lucide-react";
import { Link } from "wouter";
import { apiRequestJson } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

type Target = "customers" | "inventory";
type Batch = {
  id: string; fileName: string; targetType: Target; status: string; rowCount: number;
  validCount: number; invalidCount: number; duplicateCount: number; createdAt: string;
  headers: string[]; mapping: Record<string, string>;
};
type PreviewResult = { batch: Batch & { previewRows: Record<string, string>[] }; limits: { maxBytes: number; maxRows: number } };
type ValidationResult = { batchId: string; rowCount: number; validCount: number; invalidCount: number; duplicateCount: number; rows: Array<{ id: string; mappedData: Record<string, unknown>; validationErrors: string[]; status: string }> };
type HistoryResult = { batches: Batch[] };
type DetailResult = { batch: Batch; rows: Array<{ id: string; rowNumber: number; sourceData: Record<string, string>; mappedData: Record<string, unknown> | null; validationErrors: string[]; status: string }>; pagination: { page: number; limit: number; totalRows: number; totalPages: number } };

const fields: Record<Target, Array<{ key: string; label: string; required?: boolean }>> = {
  customers: [
    { key: "firstName", label: "First name", required: true }, { key: "lastName", label: "Last name", required: true },
    { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "company", label: "Company" },
    { key: "country", label: "Country" }, { key: "city", label: "City" }, { key: "status", label: "Status" },
  ],
  inventory: [
    { key: "name", label: "Product name", required: true }, { key: "sku", label: "SKU", required: true },
    { key: "category", label: "Category" }, { key: "currency", label: "Currency" }, { key: "unit", label: "Unit" },
    { key: "quantity", label: "Quantity" }, { key: "reorderLevel", label: "Reorder level" },
    { key: "unitCost", label: "Unit cost" }, { key: "salePrice", label: "Sale price" },
  ],
};
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
function suggestMapping(target: Target, headers: string[]) {
  const aliases: Record<string, string[]> = {
    firstName: ["firstname", "first", "givenname"], lastName: ["lastname", "surname", "familyname"],
    email: ["email", "emailaddress"], phone: ["phone", "phonenumber", "mobile"],
    company: ["company", "organization", "business"], country: ["country"], city: ["city", "town"],
    status: ["status"], name: ["name", "product", "productname"], sku: ["sku", "productcode", "itemcode"],
    category: ["category", "type"], currency: ["currency"], unit: ["unit", "uom"],
    quantity: ["quantity", "qty", "stock"], reorderLevel: ["reorderlevel", "reorderpoint", "minimumstock"],
    unitCost: ["unitcost", "cost", "costprice"], salePrice: ["saleprice", "sellingprice", "price"],
  };
  return Object.fromEntries(fields[target].flatMap((field) => {
    const found = headers.find((header) => aliases[field.key]?.includes(normalize(header)));
    return found ? [[field.key, found]] : [];
  }));
}

export default function DataImportsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Target>("customers");
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [history, setHistory] = useState<Batch[]>([]);
  const [detail, setDetail] = useState<DetailResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshHistory = async () => {
    try { const result = await apiRequestJson<HistoryResult>("/data-imports"); setHistory(result.batches); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load import history."); }
  };
  useEffect(() => { void refreshHistory(); }, []);
  const currentFields = useMemo(() => fields[target], [target]);

  async function createPreview() {
    if (!file) { setError("Choose a CSV file first."); return; }
    if (!file.name.toLowerCase().endsWith(".csv")) { setError("For this first release, upload a CSV file."); return; }
    if (file.size > 1_000_000) { setError("CSV files must be 1 MB or smaller."); return; }
    setBusy(true); setError(""); setNotice(""); setValidation(null); setDetail(null);
    try {
      const csvContent = await file.text();
      const result = await apiRequestJson<PreviewResult>("/data-imports/preview", {
        method: "POST", body: JSON.stringify({ fileName: file.name, targetType: target, csvContent }),
      });
      setBatch(result.batch); setPreviewRows(result.batch.previewRows);
      setMapping(suggestMapping(target, result.batch.headers));
      setNotice("File preview created. No customer or inventory records have been changed.");
      await refreshHistory();
    } catch (err) { setError(err instanceof Error ? err.message : "The CSV preview could not be created."); }
    finally { setBusy(false); }
  }

  async function validateRows() {
    if (!batch) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequestJson<ValidationResult>(`/data-imports/${batch.id}/validate`, {
        method: "POST", body: JSON.stringify({ mapping }),
      });
      setValidation(result);
      const refreshed = await apiRequestJson<DetailResult>(`/data-imports/${batch.id}?page=1&limit=100`);
      setDetail(refreshed); setBatch(refreshed.batch);
      setNotice("Validation finished. Only rows marked valid can be included in the confirmation step.");
      await refreshHistory();
    } catch (err) { setError(err instanceof Error ? err.message : "Validation failed."); }
    finally { setBusy(false); }
  }

  async function confirmImport() {
    if (!batch || !window.confirm(`Import ${validation?.validCount ?? batch.validCount} valid ${target} records into this business? Invalid and duplicate rows will be skipped. This action cannot be automatically undone.`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequestJson<{ importedCount: number; skippedCount: number; status: string }>(`/data-imports/${batch.id}/commit`, {
        method: "POST", body: JSON.stringify({ confirm: true }),
      });
      setNotice(`Import complete: ${result.importedCount} records added. ${result.skippedCount} rows were skipped.`);
      const refreshed = await apiRequestJson<DetailResult>(`/data-imports/${batch.id}`);
      setDetail(refreshed); setBatch(refreshed.batch);
      await refreshHistory();
    } catch (err) { setError(err instanceof Error ? err.message : "The import could not be committed."); }
    finally { setBusy(false); }
  }

  async function openBatch(id: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequestJson<DetailResult>(`/data-imports/${id}?page=1&limit=100`);
      setDetail(result); setBatch(result.batch); setTarget(result.batch.targetType);
      setMapping(result.batch.mapping ?? {}); setPreviewRows(result.rows.slice(0, 10).map((row) => row.sourceData));
      setValidation(result.batch.status === "validated" || result.batch.status === "committed" ? { batchId: result.batch.id, rowCount: result.batch.rowCount, validCount: result.batch.validCount, invalidCount: result.batch.invalidCount, duplicateCount: result.batch.duplicateCount, rows: [] } : null);
      setNotice(`Opened import history for ${result.batch.fileName}.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not open this import."); }
    finally { setBusy(false); }
  }

  async function changeDetailPage(nextPage: number) {
    if (!batch || !detail || nextPage < 1 || nextPage > detail.pagination.totalPages) return;
    setBusy(true); setError("");
    try {
      const result = await apiRequestJson<DetailResult>(`/data-imports/${batch.id}?page=${nextPage}&limit=100`);
      setDetail(result);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load this page of validation results."); }
    finally { setBusy(false); }
  }

  async function cancelBatch() {
    if (!batch || !window.confirm("Cancel this staged import? No business records will be added.")) return;
    setBusy(true); setError("");
    try {
      await apiRequestJson<void>(`/data-imports/${batch.id}/cancel`, { method: "POST", body: JSON.stringify({}) });
      setNotice("Staged import cancelled."); setBatch(null); setDetail(null); setValidation(null); await refreshHistory();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not cancel this import."); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-3 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Link href="/data-intelligence">Data Intelligence</Link><span>/</span><span>Data imports</span></div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Safe staged data import</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Upload, preview, map and validate CSV records before an authorized user confirms the import. Your live records are not changed during preview or validation.</p>
        </div>
        <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" /> Business-scoped staging</Badge>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{notice}</div>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" /> 1. Upload your CSV</CardTitle><CardDescription>Maximum file size 1 MB and 5,000 data rows. XLSX support is not included in this first release.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Records to import
                <Select value={target} onValueChange={(value) => { setTarget(value as Target); setBatch(null); setValidation(null); setDetail(null); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="customers">CRM customers</SelectItem><SelectItem value="inventory">Inventory products</SelectItem></SelectContent>
                </Select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">CSV file
                <input ref={fileRef} type="file" accept=".csv,text/csv" className="block w-full rounded-md border bg-background p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-foreground" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              </label>
            </div>
            {file && <p className="text-xs text-muted-foreground">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>}
            <Button onClick={createPreview} disabled={busy || !file} className="w-full sm:w-auto"><Upload className="mr-2 h-4 w-4" />{busy ? "Working…" : "Create safe preview"}</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Import safeguards</CardTitle><CardDescription>How Kaira protects your existing records.</CardDescription></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>Business scope is resolved by your signed-in session, not by the uploaded file.</span></div>
            <div className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>Uploads are staged separately; preview and validation do not write to CRM or inventory.</span></div>
            <div className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>Duplicate and invalid rows are flagged before confirmation.</span></div>
            <div className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>Only owners/admins can confirm a commit.</span></div>
          </CardContent>
        </Card>
      </div>

      {batch && <Card>
        <CardHeader><CardTitle>2. Map source columns</CardTitle><CardDescription>{batch.fileName} · {batch.rowCount.toLocaleString()} data rows · {batch.targetType === "customers" ? "CRM customers" : "Inventory products"}</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {currentFields.map((field) => <label key={field.key} className="space-y-1.5 text-sm font-medium">{field.label}{field.required && <span className="text-destructive"> *</span>}
              <Select value={mapping[field.key] || "__skip"} onValueChange={(value) => setMapping((current) => ({ ...current, [field.key]: value === "__skip" ? "" : value }))}>
                <SelectTrigger><SelectValue placeholder="Choose source column" /></SelectTrigger><SelectContent><SelectItem value="__skip">Do not map</SelectItem>{batch.headers.map((header) => <SelectItem key={header} value={header}>{header}</SelectItem>)}</SelectContent>
              </Select>
            </label>)}
          </div>
          <div className="flex flex-wrap gap-2"><Button onClick={validateRows} disabled={busy}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}Validate rows</Button>{batch.status !== "committed" && batch.status !== "cancelled" && <Button variant="outline" onClick={cancelBatch} disabled={busy}><XCircle className="mr-2 h-4 w-4" />Cancel staged import</Button>}</div>
          {previewRows.length > 0 && <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-muted"><tr>{batch.headers.map((header) => <th key={header} className="px-3 py-2 font-semibold">{header}</th>)}</tr></thead><tbody>{previewRows.map((row, index) => <tr key={index} className="border-t">{batch.headers.map((header) => <td key={header} className="max-w-48 truncate px-3 py-2">{row[header]}</td>)}</tr>)}</tbody></table></div>}
        </CardContent>
      </Card>}

      {validation && <Card>
        <CardHeader><CardTitle>3. Validation results</CardTitle><CardDescription>Review the results carefully before committing any valid rows.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Total rows</p><p className="text-2xl font-bold">{validation.rowCount}</p></div>
            <div className="rounded-lg bg-emerald-500/10 p-3"><p className="text-xs text-muted-foreground">Valid</p><p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{validation.validCount}</p></div>
            <div className="rounded-lg bg-amber-500/10 p-3"><p className="text-xs text-muted-foreground">Duplicates</p><p className="text-2xl font-bold">{validation.duplicateCount}</p></div>
            <div className="rounded-lg bg-destructive/10 p-3"><p className="text-xs text-muted-foreground">Invalid</p><p className="text-2xl font-bold">{validation.invalidCount}</p></div>
          </div>
          {detail && <div className="space-y-2">
            <div className="max-h-64 space-y-2 overflow-auto rounded-lg border p-3">
              {detail.rows.filter((row) => row.validationErrors.length).length
                ? detail.rows.filter((row) => row.validationErrors.length).map((row) => <div key={row.id} className="text-xs"><span className="font-semibold">Row {row.rowNumber} · {row.status}:</span> {row.validationErrors.join(" ")}</div>)
                : <p className="text-xs text-muted-foreground">No row-level issues on this page.</p>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Showing rows {(detail.pagination.page - 1) * detail.pagination.limit + 1}–{Math.min(detail.pagination.page * detail.pagination.limit, detail.pagination.totalRows)} of {detail.pagination.totalRows}</span>
              <div className="flex gap-2"><Button variant="outline" size="sm" disabled={busy || detail.pagination.page <= 1} onClick={() => changeDetailPage(detail.pagination.page - 1)}>Previous</Button><span className="self-center">Page {detail.pagination.page} of {detail.pagination.totalPages}</span><Button variant="outline" size="sm" disabled={busy || detail.pagination.page >= detail.pagination.totalPages} onClick={() => changeDetailPage(detail.pagination.page + 1)}>Next</Button></div>
            </div>
          </div>}
          {batch?.status === "validated" && validation.validCount > 0 && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4"><p className="text-sm font-semibold">Final confirmation required</p><p className="mt-1 text-xs text-muted-foreground">Confirming adds {validation.validCount} valid {target} records to your current business. {validation.invalidCount + validation.duplicateCount} rows will be skipped. This action is recorded in the activity log.</p><Button className="mt-3" onClick={confirmImport} disabled={busy}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}Confirm and import {validation.validCount} records</Button></div>}
          {batch?.status === "committed" && <Badge className="bg-emerald-600">Import committed</Badge>}
        </CardContent>
      </Card>}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" /> Import history</CardTitle><CardDescription>Recent staged and completed imports for this business.</CardDescription></CardHeader>
        <CardContent>{history.length ? <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">File</th><th>Target</th><th>Rows</th><th>Status</th><th></th></tr></thead><tbody>{history.map((item) => <tr key={item.id} className="border-b"><td className="py-3 font-medium">{item.fileName}</td><td>{item.targetType}</td><td>{item.rowCount}</td><td><Badge variant={item.status === "committed" ? "default" : "outline"}>{item.status}</Badge></td><td className="text-right"><Button variant="ghost" size="sm" onClick={() => openBatch(item.id)}>Open</Button></td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No imports yet. Your staged import history will appear here.</p>}</CardContent>
      </Card>
    </div>
  );
}
