import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type CurrencyPickerOption = { value: string; flag: string; label: string };
type CurrencyPickerProps = { value: string; onValueChange: (value: string) => void; options: CurrencyPickerOption[]; ariaLabel: string; className?: string; disabled?: boolean };

const FLAG_COUNTRY: Record<string, { label: string; code: string }> = {
  GMD:{label:"Flag of The Gambia",code:"gm"},NGN:{label:"Flag of Nigeria",code:"ng"},SLE:{label:"Flag of Sierra Leone",code:"sl"},GHS:{label:"Flag of Ghana",code:"gh"},USD:{label:"Flag of the United States",code:"us"},EUR:{label:"Flag of the European Union",code:"eu"},GBP:{label:"Flag of the United Kingdom",code:"gb"},
};
function CurrencyFlag({currency,flag,className="h-5 w-7"}:{currency:string;flag:string;className?:string}){
 const meta=FLAG_COUNTRY[currency];
 if(!meta)return <span role="img" aria-label={currency+" flag"} className={className+" inline-flex items-center justify-center text-base leading-none"}>{flag}</span>;
 const common={role:"img" as const,"aria-label":meta.label,viewBox:"0 0 28 20",className,focusable:false as const};
 switch(currency){
 case "GMD":return <svg {...common}><rect width="28" height="20" fill="#fff"/><rect width="28" height="6" fill="#CE1126"/><rect width="28" height="5" y="7.5" fill="#0C1C8C"/><rect width="28" height="6" y="14" fill="#3A7728"/><rect width="28" height="1.5" y="6" fill="#fff"/><rect width="28" height="1.5" y="12.5" fill="#fff"/></svg>;
 case "NGN":return <svg {...common}><rect width="28" height="20" fill="#fff"/><rect width="9.34" height="20" fill="#008751"/><rect width="9.33" height="20" x="18.67" fill="#008751"/></svg>;
 case "SLE":return <svg {...common}><rect width="28" height="20" fill="#fff"/><rect width="28" height="6.67" fill="#1EB53A"/><rect width="28" height="6.66" y="13.34" fill="#0072C6"/></svg>;
 case "GHS":return <svg {...common}><rect width="28" height="20" fill="#FCD116"/><rect width="28" height="6.67" fill="#CE1126"/><rect width="28" height="6.66" y="13.34" fill="#006B3F"/><path d="m14 7 1.2 3.7h3.9l-3.15 2.3 1.2 3.7L14 14.4l-3.15 2.3 1.2-3.7-3.15-2.3h3.9z" fill="#000"/></svg>;
 case "USD":return <svg {...common}><rect width="28" height="20" fill="#fff"/>{Array.from({length:13},(_,i)=><rect key={i} y={i*20/13} width="28" height={20/13} fill={i%2===0?"#B22234":"#fff"}/>)}<rect width="12" height="10.8" fill="#3C3B6E"/></svg>;
 case "EUR":return <svg {...common}><rect width="28" height="20" fill="#003399"/>{Array.from({length:12},(_,i)=>{const a=i*Math.PI/6-Math.PI/2;return <circle key={i} cx={14+Math.cos(a)*6} cy={10+Math.sin(a)*6} r="1" fill="#FFCC00"/>;})}</svg>;
 case "GBP":return <svg {...common}><rect width="28" height="20" fill="#012169"/><path d="M0 0 28 20 M28 0 0 20" stroke="#fff" strokeWidth="5"/><path d="M0 0 28 20 M28 0 0 20" stroke="#C8102E" strokeWidth="2"/><path d="M14 0 V20 M0 10 H28" stroke="#fff" strokeWidth="7"/><path d="M14 0 V20 M0 10 H28" stroke="#C8102E" strokeWidth="3.5"/></svg>;
 default:return <span aria-hidden="true" className={className+" inline-flex items-center justify-center rounded-[2px] bg-muted px-1 text-[9px] font-bold text-muted-foreground"}>{currency}</span>;
 }
}
export function CurrencyPicker({value,onValueChange,options,ariaLabel,className,disabled=false}:CurrencyPickerProps){
 const selected=options.find(o=>o.value===value)??options[0];
 return <div className={`flex min-w-0 items-center gap-2 rounded-md border border-input bg-background px-2 ${className??""}`}>
 {selected&&<CurrencyFlag currency={selected.value} flag={selected.flag} className="h-5 w-7 shrink-0 rounded-[2px] shadow-sm"/>}
 <Select value={value} onValueChange={onValueChange} disabled={disabled}><SelectTrigger disabled={disabled} aria-label={ariaLabel} className="min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none focus:ring-0"><SelectValue>{selected?.label}</SelectValue></SelectTrigger><SelectContent>{options.map(o=><SelectItem key={o.value} value={o.value}><span className="inline-flex items-center gap-2"><CurrencyFlag currency={o.value} flag={o.flag} className="h-5 w-7 shrink-0 rounded-[2px] shadow-sm"/><span>{o.label}</span></span></SelectItem>)}</SelectContent></Select>
 </div>;
}
const AFRICAN:CurrencyPickerOption[]=[
{value:"GMD",flag:"🇬🇲",label:"GMD — Gambian dalasi"} ,
{value:"NGN",flag:"🇳🇬",label:"NGN — Nigerian naira"} ,
{value:"SLE",flag:"🇸🇱",label:"SLE — Sierra Leonean leone"} ,
{value:"GHS",flag:"🇬🇭",label:"GHS — Ghanaian cedi"} ,
{value:"XOF",flag:"🌍",label:"XOF — West African CFA franc"} ,
{value:"XAF",flag:"🌍",label:"XAF — Central African CFA franc"} ,
{value:"ZMW",flag:"🇿🇲",label:"ZMW — Zambian kwacha"} ,
{value:"KES",flag:"🇰🇪",label:"KES — Kenyan shilling"} ,
{value:"UGX",flag:"🇺🇬",label:"UGX — Ugandan shilling"} ,
{value:"TZS",flag:"🇹🇿",label:"TZS — Tanzanian shilling"} ,
{value:"RWF",flag:"🇷🇼",label:"RWF — Rwandan franc"} ,
{value:"BIF",flag:"🇧🇮",label:"BIF — Burundian franc"} ,
{value:"ETB",flag:"🇪🇹",label:"ETB — Ethiopian birr"} ,
{value:"MZN",flag:"🇲🇿",label:"MZN — Mozambican metical"} ,
{value:"ZAR",flag:"🇿🇦",label:"ZAR — South African rand"} ,
{value:"BWP",flag:"🇧🇼",label:"BWP — Botswana pula"} ,
{value:"NAD",flag:"🇳🇦",label:"NAD — Namibian dollar"} ,
{value:"LSL",flag:"🇱🇸",label:"LSL — Lesotho loti"} ,
{value:"SZL",flag:"🇸🇿",label:"SZL — Eswatini lilangeni"} ,
{value:"MWK",flag:"🇲🇼",label:"MWK — Malawian kwacha"} ,
{value:"AOA",flag:"🇦🇴",label:"AOA — Angolan kwanza"} ,
{value:"CDF",flag:"🇨🇩",label:"CDF — Congolese franc"} ,
{value:"DZD",flag:"🇩🇿",label:"DZD — Algerian dinar"} ,
{value:"EGP",flag:"🇪🇬",label:"EGP — Egyptian pound"} ,
{value:"MAD",flag:"🇲🇦",label:"MAD — Moroccan dirham"} ,
{value:"TND",flag:"🇹🇳",label:"TND — Tunisian dinar"} ,
{value:"LYD",flag:"🇱🇾",label:"LYD — Libyan dinar"} ,
{value:"GNF",flag:"🇬🇳",label:"GNF — Guinean franc"} ,
{value:"LRD",flag:"🇱🇷",label:"LRD — Liberian dollar"} ,
{value:"MRU",flag:"🇲🇷",label:"MRU — Mauritanian ouguiya"} ,
{value:"MGA",flag:"🇲🇬",label:"MGA — Malagasy ariary"} ,
{value:"MUR",flag:"🇲🇺",label:"MUR — Mauritian rupee"} ,
{value:"SCR",flag:"🇸🇨",label:"SCR — Seychellois rupee"} ,
{value:"SOS",flag:"🇸🇴",label:"SOS — Somali shilling"} ,
{value:"SSP",flag:"🇸🇸",label:"SSP — South Sudanese pound"} ,
{value:"SDG",flag:"🇸🇩",label:"SDG — Sudanese pound"} ,
{value:"STN",flag:"🇸🇹",label:"STN — São Tomé and Príncipe dobra"} ,
{value:"CVE",flag:"🇨🇻",label:"CVE — Cape Verdean escudo"} ,
{value:"DJF",flag:"🇩🇯",label:"DJF — Djiboutian franc"} ,
{value:"KMF",flag:"🇰🇲",label:"KMF — Comorian franc"} ,
{value:"ERN",flag:"🇪🇷",label:"ERN — Eritrean nakfa"} ,
{value:"ZWG",flag:"🇿🇼",label:"ZWG — Zimbabwe Gold (ZiG)"} ,
];
const GLOBAL:CurrencyPickerOption[]=[
{value:"USD",flag:"🇺🇸",label:"USD — US dollar"} ,
{value:"EUR",flag:"🇪🇺",label:"EUR — Euro"} ,
{value:"GBP",flag:"🇬🇧",label:"GBP — British pound"} ,
{value:"CAD",flag:"🇨🇦",label:"CAD — Canadian dollar"} ,
{value:"AUD",flag:"🇦🇺",label:"AUD — Australian dollar"} ,
{value:"CHF",flag:"🇨🇭",label:"CHF — Swiss franc"} ,
{value:"JPY",flag:"🇯🇵",label:"JPY — Japanese yen"} ,
{value:"CNY",flag:"🇨🇳",label:"CNY — Chinese yuan"} ,
{value:"AED",flag:"🇦🇪",label:"AED — UAE dirham"} ,
{value:"SAR",flag:"🇸🇦",label:"SAR — Saudi riyal"} ,
{value:"INR",flag:"🇮🇳",label:"INR — Indian rupee"} ,
{value:"BRL",flag:"🇧🇷",label:"BRL — Brazilian real"} ,
{value:"TRY",flag:"🇹🇷",label:"TRY — Turkish lira"} ,
{value:"NZD",flag:"🇳🇿",label:"NZD — New Zealand dollar"} ,
{value:"SGD",flag:"🇸🇬",label:"SGD — Singapore dollar"} ,
{value:"HKD",flag:"🇭🇰",label:"HKD — Hong Kong dollar"} ,
{value:"BHD",flag:"🇧🇭",label:"BHD — Bahraini dinar"} ,
{value:"IQD",flag:"🇮🇶",label:"IQD — Iraqi dinar"} ,
{value:"JOD",flag:"🇯🇴",label:"JOD — Jordanian dinar"} ,
{value:"KWD",flag:"🇰🇼",label:"KWD — Kuwaiti dinar"} ,
{value:"OMR",flag:"🇴🇲",label:"OMR — Omani rial"} ,
];
export const COMMON_CURRENCIES:CurrencyPickerOption[]=[...AFRICAN,...GLOBAL];
export const TRANSACTION_CURRENCIES:CurrencyPickerOption[]=[...AFRICAN,...GLOBAL];
