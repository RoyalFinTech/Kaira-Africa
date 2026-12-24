import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs));}
const ZERO_DECIMAL_CURRENCIES=new Set(["BIF","DJF","GNF","KMF","RWF","UGX","XAF","XOF","JPY"]);
const THREE_DECIMAL_CURRENCIES=new Set(["BHD","IQD","JOD","KWD","LYD","OMR","TND"]);
export function getCurrencyMinorUnitExponent(currency:string="GMD"):number{const code=currency.toUpperCase();return ZERO_DECIMAL_CURRENCIES.has(code)?0:THREE_DECIMAL_CURRENCIES.has(code)?3:2;}
export function formatCurrency(amount:number,currency:string="GMD"):string{return new Intl.NumberFormat(currency==="GMD"?"en-GM":"en-US",{style:"currency",currency}).format(amount);}
/** Format an exact integer minor-unit amount without converting it to Number. */
export function formatMinorUnits(minorUnits:string,currency:string="GMD"):string{
 if(!/^-?[0-9]+$/.test(minorUnits))throw new Error("Invalid minor-unit amount");
 const amount=BigInt(minorUnits),negative=amount<0n,absolute=negative?-amount:amount,exponent=getCurrencyMinorUnitExponent(currency),scale=10n**BigInt(exponent);
 const whole=absolute/scale,fraction=exponent?(absolute%scale).toString().padStart(exponent,"0"):"";
 const formatter=new Intl.NumberFormat(currency==="GMD"?"en-GM":"en-US",{style:"currency",currency,minimumFractionDigits:exponent,maximumFractionDigits:exponent});
 const formatted=formatter.formatToParts(whole).map(part=>part.type==="fraction"?fraction:part.value).join("");
 return negative?formatted.replace(/^([^0-9]*)(.*)$/,"$1-$2"):formatted;
}
export function formatDate(date:string|Date,formatStr:string="MMM dd, yyyy"):string{return format(new Date(date),formatStr);}
export function formatRelativeTime(date:string|Date):string{return formatDistanceToNow(new Date(date),{addSuffix:true});}
export function getGreeting():string{const hour=new Date().getHours();if(hour<12)return"Good morning";if(hour<18)return"Good afternoon";return"Good evening";}
export function getInitials(firstName?:string|null,lastName?:string|null):string{if(!firstName)return"K";if(!lastName)return firstName.charAt(0).toUpperCase();return(firstName.charAt(0)+lastName.charAt(0)).toUpperCase();}
/** Format user-entered monetary amounts with separators and ISO currency precision. */
export function formatMoneyInput(value:string,currency:string="GMD"):string{
 const exponent=getCurrencyMinorUnitExponent(currency),cleaned=value.replace(/[^0-9.]/g,""),firstDot=cleaned.indexOf(".");
 const normalized=firstDot<0?cleaned:cleaned.slice(0,firstDot+1)+cleaned.slice(firstDot+1).replace(/\./g,"");
 const [whole="",fraction]=normalized.split("."),grouped=whole.replace(/\B(?=(\d{3})+(?!\d))/g,",");
 return exponent===0||fraction===undefined?grouped:grouped+"."+fraction.slice(0,exponent);
}
export function parseMoneyInput(value:string):number{return Number(value.replace(/,/g,""));}
