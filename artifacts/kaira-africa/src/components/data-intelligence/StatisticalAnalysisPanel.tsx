import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity, AlertTriangle, BarChart3, LineChart, Sigma, FileText, FileSpreadsheet } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Pie, PieChart, Cell, Legend } from "recharts";
import { apiRequestJson, apiRequestBlob } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatisticalProcessControlPanel } from "./StatisticalProcessControlPanel";
import { StatisticalCalculatorToolkit } from "./StatisticalCalculatorToolkit";
import { AdvancedStatisticalMethods } from "./AdvancedStatisticalMethods";
import { SubgroupControlChartPanel } from "./SubgroupControlChartPanel";

type Forecast = { periodsAhead:number; value:number; lower95:number|null; upper95:number|null };
type Analysis = {
  generatedAt:string; periodMonths:number;
  methodology:{version:string;dateBasis:string;currencyPolicy:string;filters:{from:string;toExclusive:string;startDate:string;endDate:string;timezone:string;currency:string;transactionStatus:string;transactionType:string};trendMethod:string;forecastMethod:string;seasonalityMethod:string;qualityMethods:string};
  snapshot:{signatureAlgorithm:string;signature:string;signatureScope:string;sourceWatermarks:{customerRecords:{records:number;lastCreatedAt:string|null};transactionRecords:{records:number;lastCreatedAt:string|null}}};
  sample:{populationRecords:number|null;observedRecords:number;targetPopulationDefined:boolean;samplingFrame:string;samplingMethod:string;samplingWarning:string};
  byCurrency:Array<{currency:string;series:Array<{month:string;amount:number;count:number}>;descriptive:{count:number;mean:number|null;median:number|null;mode:number|null;varianceSample:number|null;standardDeviationSample:number|null;q1:number|null;q3:number|null};completedPaymentCount:{mean:number|null};trend:{available:boolean;reason:string|null;slope:number|null;rSquared:number|null;residualStandardError:number|null;durbinWatson:number|null;backtest:{available:boolean;observations:number;mae:number|null;naiveMae:number|null;maeImprovementPercent:number|null;mapePercent:number|null;mapeObservations:number;method:string};forecast:Forecast[]};amountCountCorrelation:number|null;seasonality:{available:boolean;reason:string|null;observations:number;lag12Correlation:number|null;seasonalAmplitude:number|null;seasonalAmplitudePercentOfMean:number|null;monthlyAverages:Array<{month:string;monthNumber:number;average:number;observations:number}>;note:string};outlierReview:{flaggedMonths:string[];note:string}}>;
  demographics:Record<string,Array<{value:string;count:number}>>;
  privacy:{minimumGroupSize:number;notice:string};
  dataQuality:{completeness:Record<string,{missing:number;completeRate:number|null}>;duplicates:{emailRecords:number;phoneRecords:number};invalid:{emailRecords:number};limitations:string[]};
};

const number = (value:number|null|undefined) => value===null||value===undefined?"—":value.toLocaleString(undefined,{maximumFractionDigits:2});
const currency = (value:number,currencyCode:string) => new Intl.NumberFormat(undefined,{style:"currency",currency:currencyCode}).format(value);
const CHART_COLORS=["hsl(var(--chart-1))","hsl(var(--chart-2))","hsl(var(--chart-3))","hsl(var(--chart-4))","hsl(var(--chart-5))"];

export function StatisticalAnalysisPanel() {
  const [months,setMonths]=useState(12);
  const [startDate,setStartDate]=useState("");
  const [endDate,setEndDate]=useState("");
  const [timezone,setTimezone]=useState("Africa/Banjul");
  const [currencyFilter,setCurrencyFilter]=useState("ALL");
  const [exporting,setExporting]=useState<"pdf"|"xlsx"|null>(null);
  const [exportError,setExportError]=useState("");
  const query=useQuery({queryKey:["data-intelligence","statistical-analysis",months,startDate,endDate,timezone,currencyFilter],queryFn:()=>{const params=new URLSearchParams({months:String(months),timezone,currency:currencyFilter});if(startDate&&endDate){params.set("startDate",startDate);params.set("endDate",endDate);}return apiRequestJson<Analysis>("/analytics/statistical-analysis?"+params.toString());},enabled:(!startDate&&!endDate)||Boolean(startDate&&endDate),staleTime:60_000});
  const data=query.data;

  const exportReport = async (format:"pdf"|"xlsx") => {
    if (!data) return;
    setExportError(""); setExporting(format);
    try {
      const reportStartDate=data.methodology.filters.startDate;
      const reportEndDate=data.methodology.filters.endDate;
      const selected=data.byCurrency.filter(item=>currencyFilter==="ALL"||item.currency===currencyFilter);
      const tables: Array<{name:string;columns:string[];rows:Array<Array<string|number|null>>}> = [];
      selected.forEach(item=>tables.push({name:item.currency+" monthly observations",columns:["Month","Payment amount ("+item.currency+")","Payment count"],rows:item.series.map(row=>[row.month,row.amount,row.count])}));
      Object.entries(data.demographics).forEach(([field,rows])=>tables.push({name:"Demographics - "+field,columns:[field,"Observed records"],rows:rows.map(row=>[row.value,row.count])}));
      tables.push({name:"CRM data completeness",columns:["Field","Missing records","Completeness percent"],rows:Object.entries(data.dataQuality.completeness).map(([field,item])=>[field,item.missing,item.completeRate])});
      selected.forEach(item=>{if(item.seasonality.available)tables.push({name:item.currency+" seasonal averages",columns:["Month","Average amount","Observations"],rows:item.seasonality.monthlyAverages.map(row=>[row.month,row.average,row.observations])});});
      const charts:Array<{title:string;type:"line"|"bar"|"pie";labels:string[];series:Array<{name:string;values:number[]}>}>=[];
      Object.entries(data.demographics).forEach(([field,rows])=>{if(rows.length>0){charts.push({title:"Customer demographics by "+field,type:"pie",labels:rows.map(row=>row.value),series:[{name:"Customers",values:rows.map(row=>row.count)}]});}});
      const completenessRows=Object.entries(data.dataQuality.completeness);
      if(completenessRows.length){charts.push({title:"CRM data completeness",type:"bar",labels:completenessRows.map(([field])=>field),series:[{name:"Complete percent",values:completenessRows.map(([,item])=>item.completeRate??0)}]});}
      selected.forEach(item=>{
        charts.push({title:item.currency+" monthly payment trend",type:"line",labels:item.series.map(row=>row.month),series:[{name:item.currency,values:item.series.map(row=>row.amount)}]});
        if(item.seasonality.available)charts.push({title:item.currency+" seasonal month averages",type:"bar",labels:item.seasonality.monthlyAverages.map(row=>row.month),series:[{name:"Average",values:item.seasonality.monthlyAverages.map(row=>row.average)}]});
      });
      const summary=["CRM records observed: "+data.sample.observedRecords+". This is the stored CRM extract, not a probability sample.","Demographic cells below "+data.privacy.minimumGroupSize+" records are suppressed.","Currencies are analysed separately; no implicit FX conversion."].concat(selected.map(item=>item.currency+" mean "+(item.descriptive.mean??"not available")+", median "+(item.descriptive.median??"not available")+", trend R-squared "+(item.trend.rSquared??"not available")+"."));
      const recommendations:string[]=[];
      selected.forEach(item=>{
        if(item.outlierReview.flaggedMonths.length)recommendations.push("Review potential "+item.currency+" IQR outlier months: "+item.outlierReview.flaggedMonths.join(", ")+".");
        if(item.trend.backtest.available&&item.trend.backtest.maeImprovementPercent!==null&&item.trend.backtest.maeImprovementPercent<0)recommendations.push(item.currency+" trend underperformed the naïve baseline in backtesting; do not rely on this forecast without further investigation.");
      });
      Object.entries(data.dataQuality.completeness).forEach(([field,item])=>{if(item.completeRate!==null&&item.completeRate<80)recommendations.push("Improve CRM "+field+" completeness ("+item.completeRate+"% currently complete).");});
      recommendations.push("Interpret statistical signals with operational context; projections do not establish causation or population representativeness.");
      const blob=await apiRequestBlob("/reports/export/"+format,{title:"Kaira Africa Statistical Analysis Report",generatedAt:data.generatedAt,filters:{startDate:reportStartDate,endDate:reportEndDate,timezone:data.methodology.filters.timezone,currency:data.methodology.filters.currency},summary,tables,charts,recommendations});
      const url=URL.createObjectURL(blob),anchor=document.createElement("a");anchor.href=url;anchor.download="kaira-africa-statistical-report."+format;document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
    } catch(error) { setExportError(error instanceof Error?error.message:"Unable to generate report file."); }
    finally { setExporting(null); }
  };

  return <section className="space-y-4" aria-labelledby="statistical-analysis-heading">\n    <StatisticalProcessControlPanel />
    <SubgroupControlChartPanel />
    <StatisticalCalculatorToolkit />
    <AdvancedStatisticalMethods />
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 id="statistical-analysis-heading" className="text-lg font-semibold flex items-center gap-2"><Sigma className="h-5 w-5 text-primary"/> Advanced Statistical Analysis</h2><p className="text-sm text-muted-foreground">Transparent descriptive statistics, time-series diagnostics and review flags.</p></div>
      <div className="flex gap-2" role="group" aria-label="Statistical analysis period">{[6,12,24,36].map(value=><Button key={value} size="sm" variant={months===value?"default":"outline"} onClick={()=>setMonths(value)}>{value} months</Button>)}</div>
    </div>

    {data&&<Card><CardHeader><CardTitle>Export complete analysis report</CardTitle><CardDescription>Download the same analysed tables and chart series shown below, with the selected timezone and currency scope.</CardDescription></CardHeader><CardContent className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-xs"><span className="text-muted-foreground">Start date</span><input type="date" className="h-9 rounded-md border bg-background px-2 text-sm" value={startDate} max={endDate||undefined} onChange={event=>setStartDate(event.target.value)}/></label>
      <label className="grid gap-1 text-xs"><span className="text-muted-foreground">End date</span><input type="date" className="h-9 rounded-md border bg-background px-2 text-sm" value={endDate} min={startDate||undefined} onChange={event=>setEndDate(event.target.value)}/></label>
      <label className="grid gap-1 text-xs"><span className="text-muted-foreground">Report timezone</span><select className="h-9 rounded-md border bg-background px-2 text-sm" value={timezone} onChange={event=>setTimezone(event.target.value)}><option value="Africa/Banjul">Africa/Banjul (GMT)</option><option value="Africa/Lagos">Africa/Lagos (WAT)</option><option value="Africa/Accra">Africa/Accra (GMT)</option><option value="UTC">UTC</option><option value="Europe/London">Europe/London</option></select></label>
      <label className="grid gap-1 text-xs"><span className="text-muted-foreground">Currency</span><select className="h-9 rounded-md border bg-background px-2 text-sm" value={currencyFilter} onChange={event=>setCurrencyFilter(event.target.value)}><option value="ALL">All currencies (separate series)</option>{data.byCurrency.map(item=><option key={item.currency} value={item.currency}>{item.currency}</option>)}</select></label>
      <Button size="sm" onClick={()=>void exportReport("pdf")} disabled={exporting!==null}><FileText className="mr-2 h-4 w-4"/>{exporting==="pdf"?"Creating PDF…":"Download PDF"}</Button>
      <Button size="sm" variant="outline" onClick={()=>void exportReport("xlsx")} disabled={exporting!==null}><FileSpreadsheet className="mr-2 h-4 w-4"/>{exporting==="xlsx"?"Creating Excel…":"Download Excel"}</Button>
      {Boolean(startDate)!==Boolean(endDate)&&<p role="alert" className="w-full text-sm text-destructive">Choose both a start date and an end date to apply a custom reporting period.</p>}
      {query.isFetching&&<p className="w-full text-xs text-muted-foreground">Updating analysis for the selected date, timezone and currency filters…</p>}
      {exportError&&<p role="alert" className="w-full text-sm text-destructive">{exportError}</p>}
      <p className="w-full text-xs text-muted-foreground">Includes observation tables, demographics, completeness, trend and seasonal series, findings and recommendations. Small demographic groups remain suppressed.</p>
    </CardContent></Card>}
    {query.isLoading?<Card><CardContent className="py-8 text-sm text-muted-foreground">Calculating business-scoped statistical summaries…</CardContent></Card>:query.isError?<div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Statistical analysis is temporarily unavailable. Existing business records have not been changed.</div>:data&&<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardDescription>CRM records observed</CardDescription><CardTitle className="text-2xl tabular-nums">{data.sample.observedRecords.toLocaleString()}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Records in this workspace; not an independently measured population</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Currency series</CardDescription><CardTitle className="text-2xl tabular-nums">{data.byCurrency.length}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Analyzed separately; no FX conversion</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Period coverage</CardDescription><CardTitle className="text-2xl tabular-nums">{months} months</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Zero-activity months retained</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Small-group privacy</CardDescription><CardTitle className="text-2xl tabular-nums">n ≥ {data.privacy.minimumGroupSize}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">Smaller demographic cells suppressed</CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Analysis provenance & reproducibility</CardTitle><CardDescription>Method and aggregate snapshot details for this analysis run.</CardDescription></CardHeader><CardContent className="grid gap-3 text-xs sm:grid-cols-2 xl:grid-cols-4">
        <div><p className="text-muted-foreground">Generated</p><p className="font-medium">{new Date(data.generatedAt).toLocaleString()}</p></div>
        <div><p className="text-muted-foreground">Method version</p><p className="font-medium">{data.methodology.version}</p></div>
        <div><p className="text-muted-foreground">Date basis / filters</p><p className="font-medium">{data.methodology.dateBasis} · {data.methodology.filters.transactionStatus} {data.methodology.filters.transactionType}s</p></div>
        <div><p className="text-muted-foreground">Aggregate snapshot signature</p><p className="font-mono font-medium break-all">{data.snapshot.signature.slice(0,20)}…</p></div>
        <div><p className="text-muted-foreground">Customer source watermark</p><p className="font-medium">{data.snapshot.sourceWatermarks.customerRecords.records.toLocaleString()} records · {data.snapshot.sourceWatermarks.customerRecords.lastCreatedAt?new Date(data.snapshot.sourceWatermarks.customerRecords.lastCreatedAt).toLocaleString():"no records"}</p></div>
        <div><p className="text-muted-foreground">Transaction source watermark</p><p className="font-medium">{data.snapshot.sourceWatermarks.transactionRecords.records.toLocaleString()} records · {data.snapshot.sourceWatermarks.transactionRecords.lastCreatedAt?new Date(data.snapshot.sourceWatermarks.transactionRecords.lastCreatedAt).toLocaleString():"no records"}</p></div>
        <div className="sm:col-span-2"><p className="text-muted-foreground">Signature scope</p><p>{data.snapshot.signatureScope}</p></div>
        <div className="sm:col-span-2"><p className="text-muted-foreground">Currency policy</p><p>{data.methodology.currencyPolicy}</p></div>
      </CardContent></Card>
      {data.byCurrency.map(item=><div key={item.currency} className="grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <Card className="min-w-0"><CardHeader><CardTitle className="flex items-center gap-2"><LineChart className="h-5 w-5 text-primary"/> {item.currency} monthly completed payments</CardTitle><CardDescription>Observed monthly totals with missing months represented as zero.</CardDescription></CardHeader><CardContent>
          <div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={item.series} margin={{top:8,right:12,left:8,bottom:4}}><defs><linearGradient id={`amount-${item.currency}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={.35}/><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip formatter={(value:number)=>currency(value,item.currency)}/><Area type="monotone" dataKey="amount" stroke="hsl(var(--primary))" fill={`url(#amount-${item.currency})`} strokeWidth={2}/></AreaChart></ResponsiveContainer></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary"/> Descriptive statistics</CardTitle><CardDescription>Monthly completed payment amounts ({item.currency}).</CardDescription></CardHeader><CardContent className="space-y-3 text-sm">
          {[["Observations",number(item.descriptive.count)],["Mean",item.descriptive.mean===null?"—":currency(item.descriptive.mean,item.currency)],["Median",item.descriptive.median===null?"—":currency(item.descriptive.median,item.currency)],["Q1 / Q3",item.descriptive.q1===null||item.descriptive.q3===null?"—":`${currency(item.descriptive.q1,item.currency)} / ${currency(item.descriptive.q3,item.currency)}`],["Sample variance",number(item.descriptive.varianceSample)],["Sample standard deviation",item.descriptive.standardDeviationSample===null?"—":currency(item.descriptive.standardDeviationSample,item.currency)],["Trend R²",number(item.trend.rSquared)],["Residual standard error",number(item.trend.residualStandardError)],["Durbin–Watson diagnostic",number(item.trend.durbinWatson)],["Amount/count correlation",number(item.amountCountCorrelation)]].map(([label,value])=><div key={label} className="flex justify-between gap-2 border-b pb-2 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums text-right">{value}</span></div>)}
        </CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary"/> Preliminary trend projection</CardTitle><CardDescription>Linear trend extrapolation. Approximate prediction bands rely on model assumptions and are not guarantees.</CardDescription></CardHeader><CardContent>
          {item.trend.available?<><div className="grid gap-3 sm:grid-cols-3">{item.trend.forecast.map(f=><div key={f.periodsAhead} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Month +{f.periodsAhead}</p><p className="mt-1 text-lg font-semibold tabular-nums">{currency(f.value,item.currency)}</p><p className="mt-1 text-xs text-muted-foreground">Approx. 95% prediction range: {f.lower95===null||f.upper95===null?"Unavailable":`${currency(f.lower95,item.currency)} – ${currency(f.upper95,item.currency)}`}</p></div>)}</div><div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">{item.trend.backtest.available?`Backtest: ${item.trend.backtest.observations} one-step holdouts · trend MAE ${number(item.trend.backtest.mae)} · naïve MAE ${number(item.trend.backtest.naiveMae)} · MAE improvement vs naïve ${item.trend.backtest.maeImprovementPercent===null?"not available":`${number(item.trend.backtest.maeImprovementPercent)}%`} · MAPE ${item.trend.backtest.mapePercent===null?"not available":`${number(item.trend.backtest.mapePercent)}%`}.`:item.trend.backtest.method} Residual diagnostic (Durbin–Watson): {number(item.trend.durbinWatson)}. Screening diagnostics only; residual normality and independence are not certified.</div></>:<p className="text-sm text-muted-foreground">{item.trend.reason}</p>}
          {item.outlierReview.flaggedMonths.length>0&&<div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-600"/><span>Review potential IQR outliers in: {item.outlierReview.flaggedMonths.join(", ")}. No values were removed or edited.</span></div>}
        </CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Seasonality screening</CardTitle><CardDescription>Month-of-year patterns compared across at least two annual cycles; descriptive, not a statistical significance test.</CardDescription></CardHeader><CardContent>{item.seasonality.available?<><div className="mb-3 grid gap-2 sm:grid-cols-3 text-sm"><div><span className="text-muted-foreground">Lag-12 correlation</span><p className="font-semibold tabular-nums">{number(item.seasonality.lag12Correlation)}</p></div><div><span className="text-muted-foreground">Seasonal amplitude</span><p className="font-semibold tabular-nums">{currency(item.seasonality.seasonalAmplitude??0,item.currency)}</p></div><div><span className="text-muted-foreground">Amplitude / mean</span><p className="font-semibold tabular-nums">{item.seasonality.seasonalAmplitudePercentOfMean===null?"—":number(item.seasonality.seasonalAmplitudePercentOfMean)+"%"}</p></div></div><div className="h-[220px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={item.seasonality.monthlyAverages} margin={{top:8,right:12,left:8,bottom:4}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip formatter={(value:number)=>currency(value,item.currency)}/><Bar dataKey="average" name="Average monthly amount" fill="hsl(var(--primary))" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div><p className="mt-2 text-xs text-muted-foreground">{item.seasonality.note}</p></>:<p className="text-sm text-muted-foreground">{item.seasonality.reason}</p>}</CardContent></Card>
      </div>)}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Data completeness</CardTitle><CardDescription>Optional CRM fields; missing values are not imputed.</CardDescription></CardHeader><CardContent className="space-y-3">{Object.entries(data.dataQuality.completeness).map(([field,item])=><div key={field}><div className="mb-1 flex justify-between text-sm"><span className="capitalize">{field}</span><span className="tabular-nums">{item.completeRate===null?"—":`${item.completeRate}%`} complete · {item.missing} missing</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:`${item.completeRate??0}%`}}/></div></div>)}<div className="mt-4 space-y-2 border-t pt-3 text-xs"><p>Records in duplicate email groups: <strong>{data.dataQuality.duplicates.emailRecords}</strong></p><p>Records in duplicate phone groups: <strong>{data.dataQuality.duplicates.phoneRecords}</strong></p><p>Basic invalid email formats: <strong>{data.dataQuality.invalid.emailRecords}</strong></p><p className="text-muted-foreground">These are review flags only. No records are merged or changed; email syntax does not verify ownership or deliverability.</p></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Methodology & limitations</CardTitle><CardDescription>Interpret results in context; these are not audit opinions.</CardDescription></CardHeader><CardContent className="space-y-2 text-xs leading-5 text-muted-foreground"><p>{data.sample.samplingMethod}</p><p>{data.sample.samplingWarning}</p>{data.dataQuality.limitations.map(item=><p key={item}>• {item}</p>)}<p>{data.privacy.notice}</p></CardContent></Card>
      </div>
      <section className="space-y-3" aria-label="Demographic visualisations">
        <div><h3 className="text-lg font-semibold">Demographic breakdowns</h3><p className="text-sm text-muted-foreground">Pie charts use only categories meeting the minimum group-size privacy threshold.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(data.demographics).map(([field,rows])=><Card key={field} className="min-w-0"><CardHeader><CardTitle className="capitalize">Customers by {field}</CardTitle><CardDescription>{rows.length} reportable categories · small groups suppressed</CardDescription></CardHeader><CardContent>{rows.length?<div className="h-[240px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={rows} dataKey="count" nameKey="value" cx="50%" cy="45%" outerRadius={78} label={({percent})=>(percent*100).toFixed(0)+"%"}>{rows.map((entry,index)=><Cell key={entry.value} fill={CHART_COLORS[index%CHART_COLORS.length]}/>)}</Pie><Tooltip formatter={(value:number)=>[value,"Customers"]}/><Legend/></PieChart></ResponsiveContainer></div>:<p className="py-8 text-center text-sm text-muted-foreground">No reportable demographic categories yet.</p>}</CardContent></Card>)}
        </div>
      </section>
      <Card><CardHeader><CardTitle>CRM field completeness comparison</CardTitle><CardDescription>Share of stored customer records with each optional field completed.</CardDescription></CardHeader><CardContent><div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={Object.entries(data.dataQuality.completeness).map(([field,item])=>({field,complete:item.completeRate??0,missing:item.missing}))} margin={{top:8,right:12,left:8,bottom:8}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="field" tick={{fontSize:11}}/><YAxis domain={[0,100]} tickFormatter={value=>value+"%"}/><Tooltip formatter={(value:number)=>[value+"%","Complete"]}/><Bar dataKey="complete" name="Complete percent" fill="hsl(var(--primary))" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></CardContent></Card>
    </>}
  </section>;
}
