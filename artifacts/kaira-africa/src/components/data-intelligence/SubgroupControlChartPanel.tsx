import { useMemo, useState } from "react";
import { Activity, Calculator, FileSpreadsheet, FileText } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequestBlob } from "@/lib/api-client";
import { calculateSubgroupChart, classifyControlZone, parseSubgroups } from "./subgroup-control-chart";
import type { SubgroupChartResult } from "./subgroup-control-chart";

const initial="S1: 12, 14, 13, 15; S2: 13, 15, 14, 16; S3: 12, 13, 14, 15; S4: 14, 15, 16, 15; S5: 13, 14, 15, 14; S6: 14, 16, 15, 17; S7: 13, 14, 13, 15; S8: 12, 14, 13, 14";
const fmt=(value:number)=>value.toLocaleString(undefined,{maximumFractionDigits:4});
function Chart({title,data,center,warning,control,seriesKey}:{title:string;data:Array<Record<string,string|number>>;center:number;warning:{lower:number;upper:number};control:{lower:number;upper:number};seriesKey:string}){
 const observed=data.map(point=>Number(point[seriesKey]));
 const minimum=Math.min(...observed,control.lower),maximum=Math.max(...observed,control.upper);
 const padding=(maximum-minimum)*0.08||Math.max(Math.abs(maximum)*0.08,1);
 const domainMinimum=minimum-padding,domainMaximum=maximum+padding;
 const zoneData=data.map(point=>({...point,zone:classifyControlZone(Number(point[seriesKey]),{center,warning,control})}));
 return <div className="space-y-2"><h4 className="text-sm font-semibold">{title}</h4><div className="h-[300px] w-full rounded-lg border p-2" role="img" aria-label={title+" subgroup control chart with normal, warning and danger zones"}><ResponsiveContainer width="100%" height="100%"><LineChart data={zoneData} margin={{top:18,right:30,left:12,bottom:10}}><CartesianGrid strokeDasharray="3 3" vertical={false}/>
 <ReferenceArea y1={domainMinimum} y2={control.lower} fill="#dc2626" fillOpacity={0.12} ifOverflow="hidden"/><ReferenceArea y1={control.lower} y2={warning.lower} fill="#d97706" fillOpacity={0.16} ifOverflow="hidden"/><ReferenceArea y1={warning.lower} y2={warning.upper} fill="#16a34a" fillOpacity={0.08} ifOverflow="hidden"/><ReferenceArea y1={warning.upper} y2={control.upper} fill="#d97706" fillOpacity={0.16} ifOverflow="hidden"/><ReferenceArea y1={control.upper} y2={domainMaximum} fill="#dc2626" fillOpacity={0.12} ifOverflow="hidden"/>
 <XAxis dataKey="label" tick={{fontSize:11}}/><YAxis domain={[domainMinimum,domainMaximum]} tick={{fontSize:11}}/><Tooltip/><ReferenceLine y={control.upper} stroke="#dc2626" strokeWidth={2} strokeDasharray="5 3" label={{value:"UCL · danger",position:"insideTopRight",fontSize:10}}/><ReferenceLine y={warning.upper} stroke="#d97706" strokeDasharray="3 3" label={{value:"UWL · warning",position:"insideTopRight",fontSize:10}}/><ReferenceLine y={center} stroke="#2563eb" strokeWidth={2} label={{value:"CL · normal centre",position:"insideBottomRight",fontSize:10}}/><ReferenceLine y={warning.lower} stroke="#d97706" strokeDasharray="3 3" label={{value:"LWL · warning",position:"insideBottomRight",fontSize:10}}/><ReferenceLine y={control.lower} stroke="#dc2626" strokeWidth={2} strokeDasharray="5 3" label={{value:"LCL · danger",position:"insideBottomRight",fontSize:10}}/><Line type="linear" dataKey={seriesKey} name={title} stroke="hsl(var(--primary))" strokeWidth={2} dot={{r:4}} activeDot={{r:6}} isAnimationActive={false}/>
 </LineChart></ResponsiveContainer></div><div className="flex flex-wrap gap-x-4 gap-y-1 text-xs"><span className="text-green-700">● Normal: between warning limits</span><span className="text-amber-700">● Warning: beyond warning, inside control limit</span><span className="text-red-700">● Danger: beyond control limit</span></div><div className="grid gap-2 sm:grid-cols-5 text-xs"><p>CL: <strong>{fmt(center)}</strong></p><p>UWL: <strong>{fmt(warning.upper)}</strong></p><p>LWL: <strong>{fmt(warning.lower)}</strong></p><p>UCL: <strong>{fmt(control.upper)}</strong></p><p>LCL: <strong>{fmt(control.lower)}</strong></p></div><p className="text-xs text-muted-foreground">Each plotted point is the calculated value for the same subgroup shown in the observation table. Points outside warning or control boundaries are interpreted symmetrically above and below the centre line.</p></div>;
}
export function SubgroupControlChartPanel(){
 const [kind,setKind]=useState<"xbar-r"|"xbar-s">("xbar-r");
 const [raw,setRaw]=useState(initial);
 const [result,setResult]=useState<SubgroupChartResult|null>(null);
 const [error,setError]=useState("");
 const [exporting,setExporting]=useState<"pdf"|"xlsx"|null>(null);
 const [exportError,setExportError]=useState("");
 const groups=useMemo(()=>parseSubgroups(raw),[raw]);
 const calculate=()=>{setError("");try{setResult(calculateSubgroupChart(groups,kind));}catch(e){setResult(null);setError(e instanceof Error?e.message:"Unable to calculate subgroup chart.");}};
 const exportResult=async(format:"pdf"|"xlsx")=>{
  if(!result)return;
  setExporting(format);setExportError("");
  try{
   const labels=result.points.map(point=>point.label);
   const repeated=(value:number)=>labels.map(()=>value);
   const meanValues=result.points.map(point=>point.mean);
   const dispersionValues=result.points.map(point=>point.dispersion);
   const meanLimits=result.meanLimits,dispersionLimits=result.dispersionLimits;
   const limitRows=result.points.map(point=>[
    point.label,point.mean,point.dispersion,
    meanLimits.control.lower,meanLimits.warning.lower,meanLimits.center,meanLimits.warning.upper,meanLimits.control.upper,
    dispersionLimits.control.lower,dispersionLimits.warning.lower,dispersionLimits.center,dispersionLimits.warning.upper,dispersionLimits.control.upper
   ]);
   const tables=[
    {name:"Subgroup chart observations and limits",columns:["Subgroup","Mean","Range or sample SD","X-bar LCL","X-bar LWL","X-bar CL","X-bar UWL","X-bar UCL","Variability LCL","Variability LWL","Variability CL","Variability UWL","Variability UCL"],rows:limitRows},
    {name:"Signal review",columns:["Chart","Rule","Subgroups","Review note"],rows:result.signals.map(item=>[item.chart,item.signal.rule,item.signal.indices.join(", "),item.signal.message])}
   ];
   const charts=[
    {title:"X-bar subgroup means",type:"line" as const,labels,series:[
     {name:"Subgroup mean",values:meanValues},{name:"UCL",values:repeated(meanLimits.control.upper)},{name:"UWL",values:repeated(meanLimits.warning.upper)},{name:"Centre",values:repeated(meanLimits.center)},{name:"LWL",values:repeated(meanLimits.warning.lower)},{name:"LCL",values:repeated(meanLimits.control.lower)}
    ]},
    {title:kind==="xbar-r"?"Subgroup ranges":"Subgroup sample standard deviations",type:"line" as const,labels,series:[
     {name:kind==="xbar-r"?"Range":"Sample SD",values:dispersionValues},{name:"UCL",values:repeated(dispersionLimits.control.upper)},{name:"UWL",values:repeated(dispersionLimits.warning.upper)},{name:"Centre",values:repeated(dispersionLimits.center)},{name:"LWL",values:repeated(dispersionLimits.warning.lower)},{name:"LCL",values:repeated(dispersionLimits.control.lower)}
    ]}
   ];
   const generatedAt=new Date().toISOString();
   const day=generatedAt.slice(0,10);
   const summary=[
    "Manual subgroup worksheet; observations were entered by the user and are not fetched from Kaira Africa business records.",
    "Chart method: "+result.method,
    "Subgroup count: "+result.points.length+"; subgroup size: "+result.subgroupSize+".",
    "Within-subgroup sigma estimate: "+result.sigmaEstimate+".",
    "Signals detected: "+result.signals.length+"."
   ];
   const recommendations=result.signals.map(item=>item.chart+" — "+item.signal.rule+" at subgroups "+item.signal.indices.join(", ")+": "+item.signal.message);
   recommendations.push("Signals are investigation prompts, not proof of assignable causes or automatic process diagnoses.");
   recommendations.push("Control limits assume independent, representative rational subgroups and an adequately stable process. Warning limits use an approximate two-sigma calculation.");
   const blob=await apiRequestBlob("/reports/export/"+format,{
    title:"Kaira Africa "+(kind==="xbar-r"?"X-bar/R":"X-bar/S")+" Subgroup Control Chart",
    generatedAt,filters:{startDate:day,endDate:day,timezone:"Africa/Banjul",currency:"ALL"},
    summary,tables,charts,recommendations
   });
   const url=URL.createObjectURL(blob),anchor=document.createElement("a");
   anchor.href=url;anchor.download="kaira-africa-"+kind+"-subgroup-control-chart."+format;
   document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
  }catch(e){setExportError(e instanceof Error?e.message:"Unable to export subgroup worksheet.");}
  finally{setExporting(null);}
 };
 return <Card className="border-primary/20">
  <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary"/> Subgroup control charts</CardTitle><CardDescription>Use repeated measurements collected under comparable conditions within each subgroup. Enter 8–100 equal-sized subgroups, with 2–10 observations in each.</CardDescription></CardHeader>
  <CardContent className="space-y-4">
   <div className="flex flex-wrap gap-2"><Button size="sm" variant={kind==="xbar-r"?"default":"outline"} onClick={()=>{setKind("xbar-r");setResult(null);}}>X-bar/R</Button><Button size="sm" variant={kind==="xbar-s"?"default":"outline"} onClick={()=>{setKind("xbar-s");setResult(null);}}>X-bar/S</Button></div>
   <label className="grid gap-1 text-sm"><span className="text-muted-foreground">Subgroup data — separate groups with semicolons; use label: value, value, value</span><textarea rows={5} value={raw} onChange={e=>{setRaw(e.target.value);setResult(null);}} className="w-full rounded-md border bg-background p-3 font-mono text-xs" placeholder="Shift 1: 12, 14, 13, 15; Shift 2: 13, 15, 14, 16"/></label>
   <p className="text-xs text-muted-foreground">Detected {groups.length} subgroups. The subgroup size must be consistent. Keep each subgroup rationally sampled over a short, comparable time window.</p>
   <Button size="sm" onClick={calculate}><Calculator className="mr-2 h-4 w-4"/>Calculate {kind==="xbar-r"?"X-bar/R":"X-bar/S"} charts</Button>
   {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
   {result&&<div className="space-y-4">
    <div className="grid gap-2 sm:grid-cols-3"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Subgroup size</p><p className="font-semibold">{result.subgroupSize}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Subgroups</p><p className="font-semibold">{result.points.length}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Within-subgroup sigma estimate</p><p className="font-semibold tabular-nums">{fmt(result.sigmaEstimate)}</p></div></div>
    <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[560px] text-sm"><caption className="sr-only">Subgroup observations supporting both control charts</caption><thead className="bg-muted/60"><tr><th scope="col" className="px-3 py-2 text-left">Subgroup</th><th scope="col" className="px-3 py-2 text-right">Mean</th><th scope="col" className="px-3 py-2 text-right">{kind==="xbar-r"?"Range":"Sample SD"}</th></tr></thead><tbody>{result.points.map((point,index)=><tr key={point.label+"-"+index} className="border-t"><th scope="row" className="px-3 py-2 text-left font-medium">{point.label}</th><td className="px-3 py-2 text-right tabular-nums">{fmt(point.mean)}</td><td className="px-3 py-2 text-right tabular-nums">{fmt(point.dispersion)}</td></tr>)}</tbody></table></div>
    <Chart title="X-bar chart" data={result.points.map(p=>({label:p.label,value:p.mean}))} center={result.meanLimits.center} warning={result.meanLimits.warning} control={result.meanLimits.control} seriesKey="value"/>
    <Chart title={kind==="xbar-r"?"R chart":"S chart"} data={result.points.map(p=>({label:p.label,value:p.dispersion}))} center={result.dispersionLimits.center} warning={result.dispersionLimits.warning} control={result.dispersionLimits.control} seriesKey="value"/>
    <div className="rounded-lg border p-3"><h4 className="mb-2 text-sm font-semibold">Signal review</h4>{result.signals.length?<ul className="space-y-2 text-sm">{result.signals.map((item,index)=><li key={item.chart+item.signal.rule+index} className="rounded-md bg-amber-500/5 p-2"><strong>{item.chart} · {item.signal.rule}</strong><p className="text-xs text-muted-foreground">Subgroups {item.signal.indices.join(", ")}. {item.signal.message}</p></li>)}</ul>:<p className="text-sm text-muted-foreground">No implemented control-limit or supplementary run-rule signals were detected. Continue monitoring; absence of a signal does not prove process stability.</p>}</div>
    <div className="flex flex-wrap items-center gap-2 border-t pt-3"><Button size="sm" onClick={()=>void exportResult("pdf")} disabled={exporting!==null}><FileText className="mr-2 h-4 w-4"/>{exporting==="pdf"?"Creating PDF…":"Export PDF"}</Button><Button size="sm" variant="outline" onClick={()=>void exportResult("xlsx")} disabled={exporting!==null}><FileSpreadsheet className="mr-2 h-4 w-4"/>{exporting==="xlsx"?"Creating Excel…":"Export Excel"}</Button>{exportError&&<p role="alert" className="w-full text-xs text-destructive">{exportError}</p>}</div>
    <p className="text-xs text-muted-foreground">{result.method} Warning limits use an approximate two-sigma calculation. Limits assume independent, representative rational subgroups and an adequately stable process. Signals are prompts for investigation, not proof of assignable causes.</p>
   </div>}
  </CardContent>
 </Card>;
}
