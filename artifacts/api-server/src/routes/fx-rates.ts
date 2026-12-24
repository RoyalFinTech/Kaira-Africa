import { Router, type IRouter } from "express";
import { z } from "zod";
import { requireUser, requireBusiness } from "../middlewares/auth";
import { BadRequestError } from "../lib/http-errors";
import { SUPPORTED_CURRENCY_CODES } from "../lib/currencies";
import { normalizeCurrencyAmount, crossRate, convertFxAmount, assertMatchingFxRateDates } from "../lib/fx-conversion";
import { getHistoricalFxSnapshot, getLatestFxSnapshot } from "../services/fx-rates.service";
const router:IRouter=Router();
const currencySchema=z.enum(SUPPORTED_CURRENCY_CODES);
const querySchema=z.object({
 amount:z.coerce.number().finite().positive().max(1_000_000_000),
 from:currencySchema,
 to:currencySchema,
 date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value)=>{const parsed=new Date(value+"T00:00:00.000Z");return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;},"Use a real calendar date.").optional(),
});
router.get("/fx/convert",requireUser,async(req,res)=>{
 requireBusiness(req);
 const input=querySchema.safeParse(req.query);
 if(!input.success)throw new BadRequestError("Provide a positive amount, supported from/to currencies and optional YYYY-MM-DD historical date.");
 const {amount,from,to,date}=input.data;
 let normalizedAmount:number;
 try{normalizedAmount=normalizeCurrencyAmount(amount,from);}catch{throw new BadRequestError("The amount has more decimal places than "+from+" supports.");}
 if(date&&date>new Date().toISOString().slice(0,10))throw new BadRequestError("A future FX date cannot be used.");
 if(from===to){
  res.json({amount:normalizedAmount,currency:from,convertedAmount:normalizedAmount,currencyTo:to,rate:1,rateDate:date??new Date().toISOString().slice(0,10),sourceRateDate:date??new Date().toISOString().slice(0,10),targetRateDate:date??new Date().toISOString().slice(0,10),provider:"Identity conversion",providerUpdatedAt:null,fetchedAt:null,nextUpdateAt:null,stale:false,historical:Boolean(date),attribution:null,note:"Same-currency conversion; no FX rate was applied."});
  return;
 }
 const result=date?{snapshot:await getHistoricalFxSnapshot(date,[from,to]),stale:false}:await getLatestFxSnapshot();
 const rate=crossRate(result.snapshot.rates,from,to);
 if(rate===null)throw new BadRequestError("A valid rate is not available for this currency pair.");
 const convertedAmount=convertFxAmount(normalizedAmount,rate,to);
 const sourceRateDate=result.snapshot.fallbackDates[from]??result.snapshot.rateDate;
 const targetRateDate=result.snapshot.fallbackDates[to]??result.snapshot.rateDate;
 try{assertMatchingFxRateDates(sourceRateDate,targetRateDate);}catch{throw new BadRequestError("No conversion was performed because the two currency rates use different source dates. Try another date or currency pair when both rates share the same reference date.");}
 const stale=result.stale||sourceRateDate!==result.snapshot.rateDate;
 res.json({amount:normalizedAmount,currency:from,convertedAmount,currencyTo:to,rate:Number(rate.toPrecision(12)),rateDate:result.snapshot.rateDate,sourceRateDate,targetRateDate,provider:result.snapshot.provider,providerUpdatedAt:result.snapshot.providerUpdatedAt.toISOString(),fetchedAt:result.snapshot.fetchedAt.toISOString(),nextUpdateAt:result.snapshot.nextUpdateAt.toISOString(),stale,historical:Boolean(date),attribution:{label:"Rates by exchangerates.dev",url:"https://exchangerates.dev"},note:"Indicative mid-market reference rates, not guaranteed bank, remittance or settlement quotes. Original transaction records are never changed."});
});
export default router;
