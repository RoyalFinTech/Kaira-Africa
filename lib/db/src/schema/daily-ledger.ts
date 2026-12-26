import { pgTable, uuid, text, bigint, char, date, timestamp, integer, index } from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./users";
import { inventoryProducts } from "./inventory";

/**
 * Day-to-day operator ledger. Monetary values are stored as minor units so
 * totals remain exact; the API presents decimal GMD amounts.
 */
export const dailyLedgerEntries = pgTable(
  "daily_ledger_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    relatedDebtEntryId: uuid("related_debt_entry_id"),
    entryType: text("entry_type").notNull(),
    description: text("description").notNull(),
    category: text("category"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    balanceMinor: bigint("balance_minor", { mode: "number" }),
    currency: char("currency", { length: 3 }).notNull().default("GMD"),
    customerName: text("customer_name"),
    productId: uuid("product_id").references(() => inventoryProducts.id, { onDelete: "set null" }),
    quantity: integer("quantity"),
    dueDate: date("due_date", { mode: "string" }),
    status: text("status").notNull().default("recorded"),
    recordedDate: date("recorded_date", { mode: "string" }).notNull().defaultNow(),
    recordedTime: text("recorded_time"),
    paymentMethod: text("payment_method"),
    remarks: text("remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("daily_ledger_business_date_idx").on(table.businessId, table.recordedDate),
    index("daily_ledger_business_type_date_idx").on(table.businessId, table.entryType, table.recordedDate),
    index("daily_ledger_business_status_idx").on(table.businessId, table.status),
    index("daily_ledger_related_debt_idx").on(table.businessId, table.relatedDebtEntryId),
  ],
);

export type DailyLedgerEntry = typeof dailyLedgerEntries.$inferSelect;
