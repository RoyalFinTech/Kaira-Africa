import { fromMinorUnits,toMinorUnits } from "./money";

export function crossRate(rates:Record<string,number>,from:string,to:string):number|null{
 const source=rates[from],target=rates[to];
 if(!Number.isFinite(source)||source<=0||!Number.isFinite(target)||target<=0)return null;
 const rate=target/source;
 return Number.isFinite(rate)&&rate>0?rate:null;
}
export function normalizeCurrencyAmount(amount:number,currency:string):number{
 const normalized=fromMinorUnits(toMinorUnits(amount,currency),currency);
 if(Math.abs(normalized-amount)>1e-8)throw new Error("Amount exceeds the supported minor-unit precision for "+currency+".");
 return normalized;
}
export function convertFxAmount(amount:number,rate:number,targetCurrency:string):number{
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw new Error("Invalid amount or exchange rate.");
 return fromMinorUnits(toMinorUnits(amount*rate,targetCurrency),targetCurrency);
}


/** Reject cross rates built from currency legs with different reference dates. */
export function assertMatchingFxRateDates(sourceDate:string,targetDate:string):void {
 if(sourceDate!==targetDate)throw new Error("Currency rates use different source dates.");
}
