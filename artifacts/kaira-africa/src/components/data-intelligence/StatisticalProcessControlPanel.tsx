import { useState } from "react";
import { Activity, Plus, Trash2, Calculator, FileText, FileSpreadsheet } from "lucide-react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { apiRequestJson, apiRequestBlob } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Row = { id: number; label: string; value: string };
type Result = {
  centerLine: number; sigmaEstimate: number; averageMovingRange: number;
  controlLimits: { lower: number; upper: number }; warningLimits: { lower: number; upper: number };
  points: Array<{ index: number; label: string; value: number; zScore: number; status: string }>;
  signals: Array<{ rule: string; indices: number[]; severity: string; message: string }>;
  method: string; caveat: string;
};
let nextRowId = 9;
const initialRows: Row[] = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, label: `Sample ${index + 1}`, value: "" }));

export function StatisticalProcessControlPanel() {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting,setExporting]=useState<"pdf"|"xlsx"|null>(null);
  const update = (id: number, field: "label" | "value", value: string) => setRows(current => current.map(row => row.id === id ? { ...row, [field]: value } : row));
  const calculate = async () => {
    setError(""); setResult(null);
    const observations = rows.map(row => ({ label: row.label.trim(), value: Number(row.value) }));
    if (rows.some(row => row.value.trim() === "")) { setError("Complete every observation row before calculating."); return; }
    setBusy(true);
    try {
      const response = await apiRequestJson<Result>("/analytics/control-chart", { method: "POST", body: JSON.stringify({ observations }) });
      setResult(response);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The control chart could not be calculated."); }
    finally { setBusy(false); }
  };
  const exportControlChart = async (format:"pdf"|"xlsx") => {
    if (!result) return;
    setExporting(format);
    try {
      const labels=result.points.map(point=>point.label);
      const repeated=(value:number)=>labels.map(()=>value);
      const today=new Date().toISOString().slice(0,10);
      const body={
        title:"Kaira Africa Statistical Process Control Report",
        generatedAt:new Date().toISOString(),
        filters:{startDate:today,endDate:today,timezone:"Africa/Banjul",currency:"ALL"},
        summary:[
          "Method: "Individuals (I) chart. "+result.method,
          "Centre line "+result.centerLine+"; UCL "+result.controlLimits.upper+"; LCL "+result.controlLimits.lower+".",
          "Upper warning limit "+result.warningLimits.upper+"; lower warning limit "+result.warningLimits.lower+".",
          "Estimated sigma "+result.sigmaEstimate+"; average moving range "+result.averageMovingRange+"."
        ],
        tables:[
          {name:"Collected sample observations",columns:["Sample","Observed value","Z score","Signal status"],rows:result.points.map(point=>[point.label,point.value,point.zScore,point.status])},
          {name:"Control limits",columns:["Metric","Value"],rows:[["Centre line",result.centerLine],["Upper control limit",result.controlLimits.upper],["Lower control limit",result.controlLimits.lower],["Upper warning limit",result.warningLimits.upper],["Lower warning limit",result.warningLimits.lower],["Estimated sigma",result.sigmaEstimate]]}
        ],
        charts:[{title:"Individuals control chart",type:"line",labels,series:[
          {name:"Observed value",values:result.points.map(point=>point.value)},
          {name:"UCL",values:repeated(result.controlLimits.upper)},
          {name:"Upper warning",values:repeated(result.warningLimits.upper)},
          {name:"Centre line",values:repeated(result.centerLine)},
          {name:"Lower warning",values:repeated(result.warningLimits.lower)},
          {name:"LCL",values:repeated(result.controlLimits.lower)}
        ]}],
        recommendations:result.signals.length?result.signals.map(signal=>signal.rule+": "+signal.message):["No control-limit or supplementary run-rule signals were detected. Continue monitoring. "+result.caveat]
      };
      const blob=await apiRequestBlob("/reports/export/"+format,body);
      const url=URL.createObjectURL(blob);
      const anchor=document.createElement("a");
      anchor.href=url;anchor.download="kaira-africa-spc-control-chart."+format;
      document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
    } catch(cause) {
      setError(cause instanceof Error?cause.message:"Unable to export control chart.");
    } finally { setExporting(null); }
  };
  return <Card className="border-primary/20">
    <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary"/> Statistical Process Control (SPC)</CardTitle><CardDescription>Enter observations in a spreadsheet-style table. Kaira Africa calculates an Individuals control chart, warning bands and control limits.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[440px] text-sm">
          <thead className="bg-muted/60"><tr><th className="w-16 px-3 py-2 text-left">#</th><th className="px-3 py-2 text-left">Time / sample</th><th className="px-3 py-2 text-left">Observed value</th><th className="w-16 px-3 py-2"></th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.id} className="border-t"><td className="px-3 py-2 tabular-nums text-muted-foreground">{index + 1}</td><td className="px-3 py-2"><input aria-label={`Sample ${index + 1} label`} className="h-9 w-full rounded-md border bg-background px-2" value={row.label} onChange={event => update(row.id, "label", event.target.value)} /></td><td className="px-3 py-2"><input aria-label={`Sample ${index + 1} value`} type="number" step="any" className="h-9 w-full rounded-md border bg-background px-2 tabular-nums" placeholder="Enter value" value={row.value} onChange={event => update(row.id, "value", event.target.value)} /></td><td className="px-3 py-2"><Button type="button" size="icon" variant="ghost" aria-label={`Remove sample ${index + 1}`} disabled={rows.length <= 8} onClick={() => setRows(current => current.filter(item => item.id !== row.id))}><Trash2 className="h-4 w-4"/></Button></td></tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" disabled={rows.length >= 500} onClick={() => setRows(current => [...current, { id: nextRowId++, label: `Sample ${current.length + 1}`, value: "" }])}><Plus className="mr-1 h-4 w-4"/>Add observation</Button><Button type="button" size="sm" onClick={calculate} disabled={busy}><Calculator className="mr-1 h-4 w-4"/>{busy ? "Calculating…" : "Calculate control limits"}</Button></div>
      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {result && <>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5 text-sm">
          <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Centre line (CL)</p><p className="font-semibold tabular-nums">{result.centerLine}</p></div>
          <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Upper control limit (UCL)</p><p className="font-semibold tabular-nums">{result.controlLimits.upper}</p></div>
          <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Lower control limit (LCL)</p><p className="font-semibold tabular-nums">{result.controlLimits.lower}</p></div>
          <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Upper / lower warning (±2σ)</p><p className="font-semibold tabular-nums">{result.warningLimits.upper} / {result.warningLimits.lower}</p></div>
          <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Estimated process σ</p><p className="font-semibold tabular-nums">{result.sigmaEstimate}</p></div>
        </div>
        <div className="h-[320px] w-full rounded-lg border p-2" role="img" aria-label="Individuals control chart with upper and lower control limits, warning limits and centre line"><ResponsiveContainer width="100%" height="100%"><LineChart data={result.points} margin={{ top: 16, right: 24, left: 8, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tick={{ fontSize: 11 }}/><YAxis tick={{ fontSize: 11 }}/><Tooltip/><ReferenceLine y={result.controlLimits.upper} stroke="#dc2626" strokeDasharray="5 3" label="UCL"/><ReferenceLine y={result.controlLimits.lower} stroke="#dc2626" strokeDasharray="5 3" label="LCL"/><ReferenceLine y={result.warningLimits.upper} stroke="#d97706" strokeDasharray="3 3" label="UWL"/><ReferenceLine y={result.warningLimits.lower} stroke="#d97706" strokeDasharray="3 3" label="LWL"/><ReferenceLine y={result.centerLine} stroke="#2563eb" label="CL"/><Line type="linear" dataKey="value" name="Observation" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }}/></LineChart></ResponsiveContainer></div>
        <div className="rounded-lg border p-3"><p className="mb-2 text-sm font-semibold">Process signals</p>{result.signals.length ? <ul className="space-y-2 text-sm">{result.signals.map((signal, index) => <li key={index} className="rounded-md bg-amber-500/5 p-2"><strong>{signal.rule}</strong> · observations {signal.indices.join(", ")}<p className="text-xs text-muted-foreground">{signal.message}</p></li>)}</ul> : <p className="text-sm text-muted-foreground">No control-limit or supplementary run-rule signals were detected in this dataset.</p>}</div>
        <div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={()=>void exportControlChart("pdf")} disabled={exporting!==null}><FileText className="mr-2 h-4 w-4"/>{exporting==="pdf"?"Creating PDF…":"Download chart PDF"}</Button><Button type="button" size="sm" variant="outline" onClick={()=>void exportControlChart("xlsx")} disabled={exporting!==null}><FileSpreadsheet className="mr-2 h-4 w-4"/>{exporting==="xlsx"?"Creating Excel…":"Download chart Excel"}</Button></div>
        <p className="text-xs leading-5 text-muted-foreground">{result.method} {result.caveat}</p>
      </>}
      <p className="text-xs text-muted-foreground">This is an Individuals chart for one measurement per time point. If each time point contains a subgroup of repeated measurements, use an X-bar/R or X-bar/S chart instead. Warning limits are ±2σ; control limits are ±3σ.</p>
    </CardContent>
  </Card>;
}
