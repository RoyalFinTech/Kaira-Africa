import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity, AlertTriangle, BarChart3, LineChart, Sigma } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiRequestJson } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Forecast = { periodsAhead:number; value:number; lower95:number|null; upper95:number|null };
type Analysis = {
  generatedAt:string; periodMonths:number;
  sample:{populationRecords:number|null;observedRecords:number;targetPopulationDefined:boolean;samplingFrame:string;samplingMethod:string;samplingWarning:string};
  byCurrency:Array<{currency:string;series:Array<{month:string;amount:number;count:number}>;descriptive:{count:number;mean:number|null;median:number|null;mode:number|null;varianceSample:number|null;standardDeviationSample:number|null;q1:number|null;q3:number|null};completedPaymentCount:{mean:number|null};trend:{available:boolean;reason:string|null;slope:number|null;rSquared:number|null;residualStandardError:number|null;durbinWatson:number|null;backtest:{available:boolean;observations:number;mae:number|null;mapePercent:number|null;mapeObservations:number;method:string};forecast:Forecast[]};amountCountCorrelation:number|null;outlierReview:{flaggedMonths:string[];note:string}}>;
  demographics:Record<string,Array<{value:string;count:number}>>;
  privacy:{minimumGroupSize:number;notice:string};
  dataQuality:{completeness:Record<string,{missing:number;completeRate:number|null}>;limitations:string[]};
};

const number = (value:number|null|undefined) => value===null||value===undefined?"—":value.toLocaleString(undefined,{maximumFractionDigits:2});
const currency = (value:number,currencyCode:string) => new Intl.NumberFormat(undefined,{style:"currency",currency:currencyCode}).format(value);

export function StatisticalAnalysisPanel() {
  const [months,setMonths]=useState(12);
  const query=useQuery({queryKey:["data-intelligence","statistical-analysis",months],queryFn:()=>apiRequestJson<Analysis>(`/analytics/statistical-analysis?months=${months}`),staleTime:60_000});
  const data=query.data;
  return <section className="space-y-4" aria-labelledby="statistical-analysis-heading">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 id="statistical-analysis-heading" className="text-lg font-semibold flex items-center gap-2"><Sigma className="h-5 w-5 text-primary"/> Phase 3 · Advanced Statistical Analysis</h2><p className="text-sm text-muted-foreground">Transparent descriptive statistics, time-series diagnostics and review flags.</p></div>
      <div className="flex gap-2" role="group" aria-label="Statistical analysis period">{[6,12,24,36].map(value=><Button key={value} size="sm" variant={months===value?"default":"outline"} onClick={()=>setMonths(value)}>{value} months</Button>)}</div>
    </div>
    {query.isLoading?<Card><CardContent className="py-8 text-sm text-muted-foreground">Calculating business-scoped statistical summaries…</CardContent></Card>:query.isError?<div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Statistical analysis is temporarily unavailable. Existing business records have not been changed.</div>:data&&<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardDescription>CRM records observed</CardDescription><CardTitle className="text-2xl tabular-nums">{data.sample.observedRecords.toLocaleString()}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Records in this workspace; not an independently measured population</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Currency series</CardDescription><CardTitle className="text-2xl tabular-nums">{data.byCurrency.length}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Analyzed separately; no FX conversion</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Period coverage</CardDescription><CardTitle className="text-2xl tabular-nums">{months} months</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Zero-activity months retained</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Small-group privacy</CardDescription><CardTitle className="text-2xl tabular-nums">n ≥ {data.privacy.minimumGroupSize}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Smaller demographic cells suppressed</CardContent></Card>
      </div>
      {data.byCurrency.map(item=><div key={item.currency} className="grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <Card className="min-w-0"><CardHeader><CardTitle className="flex items-center gap-2"><LineChart className="h-5 w-5 text-primary"/> {item.currency} monthly completed payments</CardTitle><CardDescription>Observed monthly totals with missing months represented as zero.</CardDescription></CardHeader><CardContent>
          <div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={item.series} margin={{top:8,right:12,left:8,bottom:4}}><defs><linearGradient id={`amount-${item.currency}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={.35}/><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip formatter={(value:number)=>currency(value,item.currency)}/><Area type="monotone" dataKey="amount" stroke="hsl(var(--primary))" fill={`url(#amount-${item.currency})`} strokeWidth={2}/></AreaChart></ResponsiveContainer></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary"/> Descriptive statistics</CardTitle><CardDescription>Monthly completed payment amounts ({item.currency}).</CardDescription></CardHeader><CardContent className="space-y-3 text-sm">
          {[["Observations",number(item.descriptive.count)],["Mean",item.descriptive.mean===null?"—":currency(item.descriptive.mean,item.currency)],["Median",item.descriptive.median===null?"—":currency(item.descriptive.median,item.currency)],["Q1 / Q3",item.descriptive.q1===null||item.descriptive.q3===null?"—":`${currency(item.descriptive.q1,item.currency)} / ${currency(item.descriptive.q3,item.currency)}`],["Sample variance",number(item.descriptive.varianceSample)],["Sample standard deviation",item.descriptive.standardDeviationSample===null?"—":currency(item.descriptive.standardDeviationSample,item.currency)],["Trend R²",number(item.trend.rSquared)],["Residual standard error",number(item.trend.residualStandardError)],["Durbin–Watson diagnostic",number(item.trend.durbinWatson)],["Amount/count correlation",number(item.amountCountCorrelation)]].map(([label,value])=><div key={label} className="flex justify-between gap-2 border-b pb-2 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums text-right">{value}</span></div>)}
        </CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary"/> Preliminary trend projection</CardTitle><CardDescription>Linear trend extrapolation. Approximate prediction bands rely on model assumptions and are not guarantees.</CardDescription></CardHeader><CardContent>
          {item.trend.available?<><div className="grid gap-3 sm:grid-cols-3">{item.trend.forecast.map(f=><div key={f.periodsAhead} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Month +{f.periodsAhead}</p><p className="mt-1 text-lg font-semibold tabular-nums">{currency(f.value,item.currency)}</p><p className="mt-1 text-xs text-muted-foreground">Approx. 95% prediction range: {f.lower95===null||f.upper95===null?"Unavailable":`${currency(f.lower95,item.currency)} – ${currency(f.upper95,item.currency)}`}</p></div>)}</div><div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">{item.trend.backtest.available?`Backtest: ${item.trend.backtest.observations} one-step holdouts · MAE ${number(item.trend.backtest.mae)} · MAPE ${item.trend.backtest.mapePercent===null?"not available":`${number(item.trend.backtest.mapePercent)}%`}.`:item.trend.backtest.method} Residual diagnostic (Durbin–Watson): {number(item.trend.durbinWatson)}. Screening diagnostics only; residual normality and independence are not certified.</div></>:<p className="text-sm text-muted-foreground">{item.trend.reason}</p>}
          {item.outlierReview.flaggedMonths.length>0&&<div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-600"/><span>Review potential IQR outliers in: {item.outlierReview.flaggedMonths.join(", ")}. No values were removed or edited.</span></div>}
        </CardContent></Card>
      </div>)}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Data completeness</CardTitle><CardDescription>Optional CRM fields; missing values are not imputed.</CardDescription></CardHeader><CardContent className="space-y-3">{Object.entries(data.dataQuality.completeness).map(([field,item])=><div key={field}><div className="mb-1 flex justify-between text-sm"><span className="capitalize">{field}</span><span className="tabular-nums">{item.completeRate===null?"—":`${item.completeRate}%`} complete · {item.missing} missing</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:`${item.completeRate??0}%`}}/></div></div>)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Methodology & limitations</CardTitle><CardDescription>Interpret results in context; these are not audit opinions.</CardDescription></CardHeader><CardContent className="space-y-2 text-xs leading-5 text-muted-foreground"><p>{data.sample.samplingMethod}</p><p>{data.sample.samplingWarning}</p>{data.dataQuality.limitations.map(item=><p key={item}>• {item}</p>)}<p>{data.privacy.notice}</p></CardContent></Card>
      </div>
    </>}
  </section>;
}
