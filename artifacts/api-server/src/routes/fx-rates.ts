import { Router,type IRouter } from "express";
import { z } from "zod";
import { requireUser,requireBusiness } from "../middlewares/auth";
import { BadRequestError } from "../lib/http-errors";
import { SUPPORTED_CURRENCY_CODES } from "../lib/currencies";

import { convertFxAmount,crossRate,getHistoricalFxSnapshot,getLatestFxSnapshot } from "../services/fx-rates.service";
import { normalizeCurrencyAmount } from "../lib/fx-conversion";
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
 if(from===to){res.json({amount:normalizedAmount,currency:from,convertedAmount:normalizedAmount,currencyTo:to,rate:1,rateDate:date??new Date().toISOString().slice(0,10),provider:"Identity conversion",providerUpdatedAt:null,fetchedAt:null,nextUpdateAt:null,stale:false,historical:Boolean(date),attribution:null,note:"Same-currency conversion; no FX rate was applied."});return;}
 const result=date?{snapshot:await getHistoricalFxSnapshot(date),stale:false}:await getLatestFxSnapshot();
 const rates=result.snapshot.rates,rate=crossRate(rates,from,to);
 if(rate===null)throw new BadRequestError("A valid rate is not available for this currency pair.");
 const convertedAmount=convertFxAmount(normalizedAmount,rate,to);
 res.json({amount:normalizedAmount,currency:from,convertedAmount,currencyTo:to,rate:Number(rate.toPrecision(12)),rateDate:result.snapshot.rateDate,provider:result.snapshot.provider,providerUpdatedAt:result.snapshot.providerUpdatedAt.toISOString(),fetchedAt:result.snapshot.fetchedAt.toISOString(),nextUpdateAt:result.snapshot.nextUpdateAt.toISOString(),stale:result.stale,historical:Boolean(date),attribution:{label:"Rates by ExchangeRate-API",url:"https://www.exchangerate-api.com"},note:"Indicative reference conversion only; not a guaranteed bank, remittance or payment execution quote. Original transaction records are never changed."});
});
export default router;
