import { pgTable, uuid, text, jsonb, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./users";
import { reports } from "./reports";

export type ReportSnapshotJson = Record<string, unknown>;

export const reportSnapshots = pgTable("report_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  reportId: uuid("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  reportType: text("report_type").notNull(),
  filters: jsonb("filters").$type<Record<string, string>>().notNull().default({}),
  timezone: text("timezone").notNull(),
  methodVersion: text("method_version").notNull(),
  sourceCoverage: jsonb("source_coverage").$type<ReportSnapshotJson>().notNull(),
  sourceWatermarks: jsonb("source_watermarks").$type<ReportSnapshotJson>().notNull(),
  payload: jsonb("payload").$type<ReportSnapshotJson>().notNull(),
  contentHash: text("content_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("report_snapshots_report_unique_idx").on(table.reportId),
  index("report_snapshots_business_created_idx").on(table.businessId, table.createdAt),
]);

export type ReportSnapshot = typeof reportSnapshots.$inferSelect;
