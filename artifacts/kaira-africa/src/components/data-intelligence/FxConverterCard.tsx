import { useState } from "react";
import { ArrowLeftRight, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CurrencyPicker,TRANSACTION_CURRENCIES } from "@/components/common/CurrencyPicker";
import { apiRequestJson } from "@/lib/api-client";

type Quote={amount:number;currency:string;convertedAmount:number;currencyTo:string;rate:number;rateDate:string;sourceRateDate:string;targetRateDate:string;provider:string;providerUpdatedAt:string|null;fetchedAt:string|null;nextUpdateAt:string|null;stale:boolean;historical:boolean;attribution:{label:string;url:string}|null;note:string};
function money(value:number,currency:string){try{return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:currency==="XOF"||currency==="XAF"||currency==="BIF"||currency==="DJF"||currency==="GNF"||currency==="KMF"||currency==="RWF"||currency==="UGX"||currency==="JPY"?0:2}).format(value);}catch{return value.toLocaleString()+" "+currency;}}
export function FxConverterCard(){
 const [amount,setAmount]=useState("100");
 const [from,setFrom]=useState("GMD");
 const [to,setTo]=useState("XOF");
 const [date,setDate]=useState("");
 const [quote,setQuote]=useState<Quote|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const convert=async()=>{
  setLoading(true);setError(null);setQuote(null);
  try{
   const query=new URLSearchParams({amount,from,to,...(date?{date}:{})});
   const result=await apiRequestJson<Quote>("/fx/convert?"+query.toString());
   setQuote(result);
  }catch(e){setError(e instanceof Error?e.message:"The conversion could not be completed. No rate was applied.");}
  finally{setLoading(false);}
 };
 return <Card>
  <CardHeader><CardTitle className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5 text-primary"/>Currency converter</CardTitle><CardDescription>Indicative daily reference conversion. Your original transactions and bookkeeping balances are never changed.</CardDescription></CardHeader>
  <CardContent className="space-y-4">
   <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr]">
    <label className="space-y-1.5 text-sm"><span className="font-medium">Amount</span><Input inputMode="decimal" type="number" min={["XAF","XOF","BIF","DJF","GNF","KMF","RWF","UGX","JPY"].includes(from)?"1":"0.01"} step={["XAF","XOF","BIF","DJF","GNF","KMF","RWF","UGX","JPY"].includes(from)?"1":"0.01"} value={amount} onChange={e=>setAmount(e.target.value)} aria-label="Amount to convert"/></label>
    <div className="space-y-1.5"><p className="text-sm font-medium">From</p><CurrencyPicker value={from} onValueChange={setFrom} options={TRANSACTION_CURRENCIES} ariaLabel="Convert from currency"/></div>
    <div className="space-y-1.5"><p className="text-sm font-medium">To</p><CurrencyPicker value={to} onValueChange={setTo} options={TRANSACTION_CURRENCIES} ariaLabel="Convert to currency"/></div>
   </div>
   <label className="block max-w-xs space-y-1.5 text-sm"><span className="font-medium">Historical date (optional)</span><Input type="date" min="1980-01-02" max={new Date().toISOString().slice(0,10)} value={date} onChange={e=>setDate(e.target.value)} aria-label="Historical exchange rate date"/></label>
   <Button type="button" onClick={()=>void convert()} disabled={loading||!amount||Number(amount)<=0}><RefreshCw className={"mr-2 h-4 w-4 "+(loading?"animate-spin":"")}/>{loading?"Getting rate…":"Convert amount"}</Button>
   {error&&<div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
   {quote&&<div aria-live="polite" className="rounded-xl border bg-muted/40 p-4 space-y-2">
    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Converted estimate</p>
    <p className="text-2xl font-bold tabular-nums">{money(quote.convertedAmount,quote.currencyTo)}</p>
    <p className="text-sm text-muted-foreground">{money(quote.amount,quote.currency)} · Rate: 1 {quote.currency} = {quote.rate.toLocaleString(undefined,{maximumSignificantDigits:10})} {quote.currencyTo}</p>
    <p className="text-xs text-muted-foreground">Source rate dates: {quote.currency} {quote.sourceRateDate} · {quote.currencyTo} {quote.targetRateDate}</p>
    <p className="text-xs text-muted-foreground">Rate date: {quote.rateDate}{quote.providerUpdatedAt?" · Provider updated: "+new Date(quote.providerUpdatedAt).toLocaleString():""}</p>
    <p className="text-xs text-muted-foreground">Source rate dates: {quote.currency} {quote.sourceRateDate} · {quote.currencyTo} {quote.targetRateDate}</p>
    {quote.stale&&<p className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300"><AlertTriangle className="h-4 w-4"/>Cached rate is stale. Treat this estimate with caution.</p>}
    <p className="text-xs leading-5 text-muted-foreground">{quote.note}</p>
    {quote.attribution&&<a href={quote.attribution.url} target="_blank" rel="noreferrer" className="inline-block text-xs font-medium text-primary underline underline-offset-2">{quote.attribution.label}</a>}
   </div>}
   <p className="text-xs leading-5 text-muted-foreground">Rates update daily. Historical rates are requested for the selected date. If a currency uses an earlier weekend or holiday rate, Kaira shows that currency’s actual source date. Some currencies have shorter history than others.</p>
  </CardContent>
 </Card>;
}
