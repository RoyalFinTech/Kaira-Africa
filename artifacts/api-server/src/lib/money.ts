import { CURRENCY_MINOR_UNIT_EXPONENTS } from "./currencies";

/** Monetary values are stored as integer ISO 4217 minor units. */
function exponentFor(currency:string):number {
 const code=currency.toUpperCase();
 const exponent=CURRENCY_MINOR_UNIT_EXPONENTS[code];
 if(exponent===undefined) throw new Error("Unsupported currency code: "+code);
 return exponent;
}
export function toMinorUnits(amount:number,currency:string):number {
 if(!Number.isFinite(amount)) throw new Error("Amount must be finite.");
 const scaled=amount*10**exponentFor(currency),result=Math.round(scaled);
 if(Math.abs(scaled-result)>1e-7) throw new Error("Amount exceeds the supported minor-unit precision for "+currency.toUpperCase()+".");
 if(!Number.isSafeInteger(result)) throw new Error("Amount exceeds safe minor-unit precision.");
 return result;
}
export function fromMinorUnits(amountMinor:number,currency:string):number {
 if(!Number.isSafeInteger(amountMinor)) throw new Error("Minor-unit amount must be a safe integer.");
 return amountMinor/10**exponentFor(currency);
}
