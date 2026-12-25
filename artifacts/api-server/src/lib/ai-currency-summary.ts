import { CURRENCY_MINOR_UNIT_EXPONENTS } from "./currencies";

/** Format exact integer ISO minor units without floating-point conversion. */
export function formatMinorUnitsExact(amountMinor: string, currency: string): string {
  const code = currency.toUpperCase();
  const exponent = CURRENCY_MINOR_UNIT_EXPONENTS[code];
  if (exponent === undefined) throw new Error("Unsupported currency code: " + code);
  if (!/^-?\d+$/.test(amountMinor)) throw new Error("Minor-unit amount must be an integer string.");

  const amount = BigInt(amountMinor);
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const scale = 10n ** BigInt(exponent);
  const whole = (absolute / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (exponent === 0) return (negative ? "-" : "") + whole;
  const fraction = (absolute % scale).toString().padStart(exponent, "0");
  return (negative ? "-" : "") + whole + "." + fraction;
}
