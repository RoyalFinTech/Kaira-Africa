import { fromMinorUnits,toMinorUnits } from "./money";

export function crossRate(rates:Record<string,number>,from:string,to:string):number|null{
 const source=rates[from],target=rates[to];
 if(!Number.isFinite(source)||source<=0||!Number.isFinite(target)||target<=0)return null;
 const rate=target/source;
 return Number.isFinite(rate)&&rate>0?rate:null;
}
export function convertFxAmount(amount:number,rate:number,targetCurrency:string):number{
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw new Error("Invalid amount or exchange rate.");
 return fromMinorUnits(toMinorUnits(amount*rate,targetCurrency),targetCurrency);
}
