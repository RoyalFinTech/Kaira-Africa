import { and, desc, eq, sql } from "drizzle-orm";
import { db, fxRateSnapshots, type FxRateSnapshot } from "@workspace/db";
import { HttpError } from "../lib/http-errors";
import { logger } from "../lib/logger";
import { crossRate, convertFxAmount } from "../lib/fx-conversion";

const PROVIDER = "exchangerates.dev";
const PROVIDER_BASE_URL = "https://api.exchangerates.dev";
const MAX_STALE_MS = 36 * 60 * 60 * 1000;
type ProviderData = {base?:string;as_of?:string;requested_date?:string;rates?:Record<string,number>;fallback_dates?:Record<string,string>};
type ProviderPayload = {success?:boolean;data?:ProviderData;error?:{code?:string;message?:string}};
export type FxSnapshotData = {rateDate:string;rates:Record<string,number>;fallbackDates:Record<string,string>;provider:string;providerUpdatedAt:Date;fetchedAt:Date;nextUpdateAt:Date};
export type FxSnapshotResult = {snapshot:FxSnapshotData;stale:boolean};
function apiKey():string {
 const key=process.env.EXCHANGERATES_API_KEY?.trim();
 if(!key)throw new HttpError(503,"fx_provider_not_configured","Exchange rates are not activated yet. Add EXCHANGERATES_API_KEY to the Kaira Africa API service environment in Render.");
 return key;
}
async function providerGet(path:string):Promise<ProviderPayload> {
 const response=await fetch(PROVIDER_BASE_URL+path,{headers:{"X-API-Key":apiKey(),accept:"application/json"},signal:AbortSignal.timeout(12000)});
 const payload=await response.json().catch(()=>null) as ProviderPayload|null;
 if(!response.ok||!payload?.success||!payload.data){
  const code=payload?.error?.code??"provider_error",message=payload?.error?.message??"The exchange-rate provider did not return a usable response.";
  if(response.status===404)throw new HttpError(404,"fx_historical_rate_unavailable",message);
  throw new HttpError(503,"fx_provider_unavailable",code==="invalid_api_key"?"The configured exchange-rate API key was rejected.":message);
 }
 return payload;
}
function parseRates(data:ProviderData,requiredCodes:string[],expectedDate?:string) {
 if(data.base!=="USD"||!data.as_of||!data.rates)throw new HttpError(503,"fx_provider_invalid_response","The exchange-rate provider returned an invalid USD-base response.");
 if(expectedDate&&data.requested_date!==expectedDate)throw new HttpError(503,"fx_provider_invalid_dates","The exchange-rate provider returned a different historical date than requested.");
 const providerUpdatedAt=new Date(data.as_of),rateDate=expectedDate??data.as_of.slice(0,10);
 if(!Number.isFinite(providerUpdatedAt.getTime())||!/^\d{4}-\d{2}-\d{2}$/.test(rateDate))throw new HttpError(503,"fx_provider_invalid_dates","The exchange-rate provider returned an invalid rate date.");
 const rates:Record<string,number>={USD:1};
 for(const [code,value] of Object.entries(data.rates))if(/^[A-Z]{3}$/.test(code)&&Number.isFinite(value)&&value>0)rates[code]=value;
 const missing=requiredCodes.filter(code=>code!=="USD"&&(!Number.isFinite(rates[code])||rates[code]<=0));
 if(missing.length)throw new HttpError(404,"fx_rate_unavailable","The provider has no rate for: "+missing.join(", ")+". No partial conversion was applied.");
 const fallbackDates:Record<string,string>={};
 for(const [code,date] of Object.entries(data.fallback_dates??{})){
  if(!/^[A-Z]{3}$/.test(code)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>rateDate)throw new HttpError(503,"fx_provider_invalid_fallback","The exchange-rate provider returned invalid fallback-date metadata.");
  fallbackDates[code]=date;
 }
 return{rateDate,rates,fallbackDates,providerUpdatedAt};
}
function fromDb(row:FxRateSnapshot):FxSnapshotData {
 return{rateDate:row.rateDate,rates:row.rates,fallbackDates:row.fallbackDates??{},provider:row.provider,providerUpdatedAt:row.providerUpdatedAt,fetchedAt:row.fetchedAt,nextUpdateAt:row.nextUpdateAt};
}
async function fetchLatestSnapshot():Promise<FxRateSnapshot> {
 const payload=await providerGet("/v1/rates/latest/USD");
 const parsed=parseRates(payload.data!,["USD"]);
 const nextUpdateAt=new Date(Date.parse(parsed.rateDate+"T00:00:00.000Z")+24*60*60*1000);
 await db.insert(fxRateSnapshots).values({baseCurrency:"USD",rateDate:parsed.rateDate,rates:parsed.rates,fallbackDates:parsed.fallbackDates,provider:PROVIDER,providerUpdatedAt:parsed.providerUpdatedAt,nextUpdateAt,fetchedAt:new Date()})
  .onConflictDoUpdate({target:[fxRateSnapshots.baseCurrency,fxRateSnapshots.rateDate],set:{rates:parsed.rates,fallbackDates:parsed.fallbackDates,provider:PROVIDER,providerUpdatedAt:parsed.providerUpdatedAt,nextUpdateAt,fetchedAt:new Date()}});
 const [saved]=await db.select().from(fxRateSnapshots).where(and(eq(fxRateSnapshots.baseCurrency,"USD"),eq(fxRateSnapshots.rateDate,parsed.rateDate))).limit(1);
 if(!saved)throw new HttpError(503,"fx_snapshot_persist_failed","The latest FX snapshot could not be stored safely.");
 return saved;
}
async function latestStored():Promise<FxRateSnapshot|undefined> {
 const [row]=await db.select().from(fxRateSnapshots).where(eq(fxRateSnapshots.baseCurrency,"USD")).orderBy(desc(fxRateSnapshots.rateDate),desc(fxRateSnapshots.fetchedAt)).limit(1);
 return row;
}
export async function getLatestFxSnapshot():Promise<FxSnapshotResult> {
 const existing=await latestStored(),now=Date.now();
 const hasUsableRates=!!existing&&existing.rates.USD===1&&Object.keys(existing.rates).length>1;
 if(existing&&hasUsableRates&&existing.nextUpdateAt.getTime()>now)return{snapshot:fromDb(existing),stale:false};
 try{return{snapshot:fromDb(await fetchLatestSnapshot()),stale:false};}
 catch(error){
  if(existing&&hasUsableRates&&now-existing.fetchedAt.getTime()<=MAX_STALE_MS)return{snapshot:fromDb(existing),stale:true};
  if(error instanceof HttpError)throw error;
  throw new HttpError(503,"fx_rates_unavailable","Current exchange rates are unavailable. No conversion was performed.");
 }
}
export async function getHistoricalFxSnapshot(date:string,currencies:string[]):Promise<FxSnapshotData> {
 const requested=[...new Set(currencies)];
 const [cached]=await db.select().from(fxRateSnapshots).where(and(eq(fxRateSnapshots.baseCurrency,"USD"),eq(fxRateSnapshots.rateDate,date))).limit(1);
 if(cached&&requested.every(code=>code==="USD"||Number.isFinite(cached.rates[code])&&cached.rates[code]>0))return fromDb(cached);
 const symbols=requested.filter(code=>code!=="USD").join(",");
 const suffix=symbols?"?symbols="+encodeURIComponent(symbols):"";
 const payload=await providerGet("/v1/rates/historical/USD/"+date+suffix);
 const parsed=parseRates(payload.data!,requested,date);
 const rateJson=JSON.stringify(parsed.rates).replace(/\x27/g,"\x27\x27");
 const fallbackJson=JSON.stringify(parsed.fallbackDates).replace(/\x27/g,"\x27\x27");
 await db.insert(fxRateSnapshots).values({baseCurrency:"USD",rateDate:date,rates:parsed.rates,fallbackDates:parsed.fallbackDates,provider:PROVIDER,providerUpdatedAt:parsed.providerUpdatedAt,nextUpdateAt:parsed.providerUpdatedAt})
  .onConflictDoUpdate({target:[fxRateSnapshots.baseCurrency,fxRateSnapshots.rateDate],set:{
   rates:sql.raw("\x27"+rateJson+"\x27::jsonb")
   ,fallbackDates:sql.raw("\x27"+fallbackJson+"\x27::jsonb"),
   provider:PROVIDER,providerUpdatedAt:parsed.providerUpdatedAt,nextUpdateAt:parsed.providerUpdatedAt,
  }});
 const [saved]=await db.select().from(fxRateSnapshots).where(and(eq(fxRateSnapshots.baseCurrency,"USD"),eq(fxRateSnapshots.rateDate,date))).limit(1);
 if(!saved||!requested.every(code=>code==="USD"||Number.isFinite(saved.rates[code])&&saved.rates[code]>0))throw new HttpError(503,"fx_snapshot_persist_failed","The historical FX snapshot could not be stored safely.");
 return fromDb(saved);
}
export async function refreshFxRatesIfDue():Promise<void> {
 try{await getLatestFxSnapshot();}
 catch(error){logger.warn({error:error instanceof Error?error.message:"unknown"},"FX snapshot refresh did not complete; cached rates remain subject to the stale-rate policy");}
}
