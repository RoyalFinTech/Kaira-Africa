import { pgTable, uuid, char, date, jsonb, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

/** Daily USD-base FX snapshots from the external provider. This is reference data, not a ledger. */
export const fxRateSnapshots = pgTable("fx_rate_snapshots",{
 id:uuid("id").primaryKey().defaultRandom(),
 baseCurrency:char("base_currency",{length:3}).notNull().default("USD"),
 rateDate:date("rate_date",{mode:"string"}).notNull(),
 rates:jsonb("rates").$type<Record<string,number>>().notNull(),
 fallbackDates:jsonb("fallback_dates").$type<Record<string,string>>().notNull().default({}),
 provider:text("provider").notNull(),
 providerUpdatedAt:timestamp("provider_updated_at",{withTimezone:true}).notNull(),
 nextUpdateAt:timestamp("next_update_at",{withTimezone:true}).notNull(),
 fetchedAt:timestamp("fetched_at",{withTimezone:true}).notNull().defaultNow(),
},(table)=>[
 uniqueIndex("fx_rate_snapshots_base_date_unique").on(table.baseCurrency,table.rateDate),
 index("fx_rate_snapshots_rate_date_idx").on(table.rateDate),
]);
export type FxRateSnapshot=typeof fxRateSnapshots.$inferSelect;
