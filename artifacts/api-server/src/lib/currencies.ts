/** Supported currencies for Kaira Africa. African currencies are listed first in the UI. */
export const SUPPORTED_CURRENCY_CODES = ["GMD","NGN","SLE","GHS","XOF","XAF","ZMW","KES","UGX","TZS","RWF","BIF","ETB","MZN","ZAR","BWP","NAD","LSL","SZL","MWK","AOA","CDF","DZD","EGP","MAD","TND","LYD","GNF","LRD","MRU","MGA","MUR","SCR","SOS","SSP","SDG","STN","CVE","DJF","KMF","ERN","USD","EUR","GBP","CAD","AUD","CHF","JPY","CNY","AED","SAR","INR","BRL","TRY","NZD","SGD","HKD","BHD","IQD","JOD","KWD","OMR","ZWG"] as const;
export type SupportedCurrencyCode = typeof SUPPORTED_CURRENCY_CODES[number];
const ZERO_DECIMAL_CURRENCIES = new Set(["BIF","DJF","GNF","KMF","RWF","UGX","XAF","XOF","JPY"]);
const THREE_DECIMAL_CURRENCIES = new Set(["BHD","IQD","JOD","KWD","LYD","OMR","TND"]);
export const CURRENCY_MINOR_UNIT_EXPONENTS: Record<string,number> = Object.fromEntries(
  SUPPORTED_CURRENCY_CODES.map((code) => [code, ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : THREE_DECIMAL_CURRENCIES.has(code) ? 3 : 2]),
);
