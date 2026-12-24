import { z } from "zod";
import { SUPPORTED_CURRENCY_CODES } from "./currencies";
/** Supported ISO 4217 currencies. Never aggregate amounts across currencies without an explicit FX quote. */
export const dailyLedgerCurrencySchema = z.enum(SUPPORTED_CURRENCY_CODES);
export type DailyLedgerCurrency = z.infer<typeof dailyLedgerCurrencySchema>;
