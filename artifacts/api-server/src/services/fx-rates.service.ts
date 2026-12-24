import { and, desc, eq, lte } from "drizzle-orm";
import { db, fxRateSnapshots, type FxRateSnapshot } from "@workspace/db";
import { SUPPORTED_CURRENCY_CODES } from "../lib/currencies";
import { HttpError } from "../lib/http-errors";

const PROVIDER = "ExchangeRate-API Open Access";
const PROVIDER_URL = "https://open.er-api.com/v6/latest/USD";
const MAX_STALE_MS = 36 * 60 * 60 * 1000;
type ProviderPayload = {
 result?: string; provider?: string; time_last_update_unix?: number;
 time_next_update_unix?: number; rates?: Record<string,number>;
};
export type FxSnapshotResult={snapshot:FxRateSnapshot;stale:boolean};

export function crossRate(rates:Record<string,number>,from:string,to:string):number|null{
 const source=rates[from],target=rates[to];
 if(!Number.isFinite(source)||source<=0||!Number.isFinite(target)||target<=0)return null;
 const rate=target/source;
 return Number.isFinite(rate)&&rate>0?rate:null;
}
export function convertFxAmount(amount:number,rate:number,targetCurrency:string):number{
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw new Error("Invalid amount or exchange rate.");
 const exponent=targetCurrency==="XAF"||targetCurrency==="XOF"||targetCurrency==="BIF"||targetCurrency==="DJF"||targetCurrency==="GNF"||targetCurrency==="KMF"||targetCurrency==="RWF"||targetCurrency==="UGX"||targetCurrency==="JPY"?0:2;
 const minor=Math.round(amount*rate*10**exponent);
 if(!Number.isSafeInteger(minor))throw new Error("Converted amount exceeds safe monetary precision.");
 return minor/10**exponent;
}
async function fetchProviderSnapshot():Promise<FxRateSnapshot>{
 const response=await fetch(PROVIDER_URL,{headers:{accept:"application/json"},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new HttpError(503,"fx_provider_unavailable","The exchange-rate provider is temporarily unavailable.");
 const payload=await response.json() as ProviderPayload;
 if(payload.result!=="success"||payload.provider!=="https://www.exchangerate-api.com"||!payload.rates||!payload.time_last_update_unix||!payload.time_next_update_unix)
  throw new HttpError(503,"fx_provider_invalid_response","The exchange-rate provider returned an invalid response.");
 const rates:Record<string,number>={};
 for(const [code,value] of Object.entries(payload.rates)){
  if(/^[A-Z]{3}$/.test(code)&&Number.isFinite(value)&&value>0)rates[code]=value;
 }
 const missing=SUPPORTED_CURRENCY_CODES.filter(code=>!Number.isFinite(rates[code])||rates[code]<=0);
 if(missing.length)throw new HttpError(503,"fx_currency_coverage_incomplete","The FX provider does not currently return rates for: "+missing.join(", ")+". No partial conversion was applied.");
 const providerUpdatedAt=new Date(payload.time_last_update_unix*1000),nextUpdateAt=new Date(payload.time_next_update_unix*1000);
 if(!Number.isFinite(providerUpdatedAt.getTime())||!Number.isFinite(nextUpdateAt.getTime())||nextUpdateAt<=providerUpdatedAt)
  throw new HttpError(503,"fx_provider_invalid_dates","The exchange-rate provider returned invalid update timestamps.");
 const rateDate=providerUpdatedAt.toISOString().slice(0,10);
 await db.insert(fxRateSnapshots).values({baseCurrency:"USD",rateDate,rates,provider:PROVIDER,providerUpdatedAt,nextUpdateAt})
  .onConflictDoNothing({target:[fxRateSnapshots.baseCurrency,fxRateSnapshots.rateDate]});
 const [saved]=await db.select().from(fxRateSnapshots).where(and(eq(fxRateSnapshots.baseCurrency,"USD"),eq(fxRateSnapshots.rateDate,rateDate))).limit(1);
 if(!saved)throw new HttpError(503,"fx_snapshot_persist_failed","The latest FX snapshot could not be stored safely.");
 return saved;
}
async function latestStored():Promise<FxRateSnapshot|undefined>{
 const [row]=await db.select().from(fxRateSnapshots).where(eq(fxRateSnapshots.baseCurrency,"USD"))
  .orderBy(desc(fxRateSnapshots.rateDate),desc(fxRateSnapshots.fetchedAt)).limit(1);
 return row;
}
export async function getLatestFxSnapshot():Promise<FxSnapshotResult>{
 const existing=await latestStored(),now=Date.now();
 if(existing&&existing.nextUpdateAt.getTime()>now)return{snapshot:existing,stale:false};
 try{return{snapshot:await fetchProviderSnapshot(),stale:false};}
 catch(error){
  if(existing&&now-existing.fetchedAt.getTime()<=MAX_STALE_MS)return{snapshot:existing,stale:true};
  if(error instanceof HttpError)throw error;
  throw new HttpError(503,"fx_rates_unavailable","Current exchange rates are unavailable. No conversion was performed.");
 }
}
export async function getHistoricalFxSnapshot(date:string):Promise<FxRateSnapshot>{
 const [row]=await db.select().from(fxRateSnapshots).where(and(eq(fxRateSnapshots.baseCurrency,"USD"),lte(fxRateSnapshots.rateDate,date)))
  .orderBy(desc(fxRateSnapshots.rateDate)).limit(1);
 if(!row)throw new HttpError(404,"fx_historical_rate_unavailable","No captured FX snapshot exists on or before "+date+". Kaira Africa never substitutes today's rate for a historical report.");
 return row;
}
export async function refreshFxRatesIfDue():Promise<void>{
 try{await getLatestFxSnapshot();}catch(error){/* startup must remain healthy when the optional external feed is down */ void error;}
}
