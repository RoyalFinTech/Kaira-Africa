import { pgTable, uuid, text, jsonb, timestamp, index } from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./users";
import { reports } from "./reports";

export type ReportDefinitionFilters = {
  startDate?: string;
  endDate?: string;
  timezone?: string;
  currency?: string;
  period?: string;
  auditRunId?: string;
  scope?: string;
  contentHash?: string | null;
};

export const reportDefinitions = pgTable("report_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  type: text("type").notNull(),
  filters: jsonb("filters").$type<ReportDefinitionFilters>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (table) => [
  index("report_definitions_business_created_idx").on(table.businessId, table.createdAt),
  index("report_definitions_business_type_idx").on(table.businessId, table.type),
]);

export const reportExportEvents = pgTable("report_export_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  actorUserId: uuid("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  reportId: uuid("report_id").references(() => reports.id, { onDelete: "set null" }),
  definitionId: uuid("definition_id").references(() => reportDefinitions.id, { onDelete: "set null" }),
  format: text("format").notNull(),
  title: text("title").notNull(),
  filters: jsonb("filters").$type<ReportDefinitionFilters>().notNull().default({}),
  action: text("action").notNull().default("generated_and_served"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("report_export_events_business_created_idx").on(table.businessId, table.createdAt),
  index("report_export_events_actor_created_idx").on(table.actorUserId, table.createdAt),
]);

export type ReportDefinition = typeof reportDefinitions.$inferSelect;
export type ReportExportEvent = typeof reportExportEvents.$inferSelect;
