import { pgTable, uuid, boolean, jsonb, text, timestamp, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { businesses } from "./businesses";
import { reports } from "./reports";
import { users } from "./users";

export const reportAccessGrants = pgTable("report_access_grants", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  reportId: uuid("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  recipientUserId: uuid("recipient_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  grantedByUserId: uuid("granted_by_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  canView: boolean("can_view").notNull().default(false),
  canDownload: boolean("can_download").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("report_access_grants_report_recipient_unique").on(table.reportId, table.recipientUserId),
  index("report_access_grants_business_recipient_idx").on(table.businessId, table.recipientUserId),
  check("report_access_grants_permission_required", sql`${table.canView} OR ${table.canDownload}`),
]);

export const reportAccessEvents = pgTable("report_access_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "restrict" }),
  reportId: uuid("report_id").notNull().references(() => reports.id, { onDelete: "restrict" }),
  grantId: uuid("grant_id").references(() => reportAccessGrants.id, { onDelete: "restrict" }),
  actorUserId: uuid("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  recipientUserId: uuid("recipient_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  permissions: jsonb("permissions").$type<{ canView: boolean; canDownload: boolean }>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("report_access_events_business_created_idx").on(table.businessId, table.createdAt),
  index("report_access_events_report_created_idx").on(table.reportId, table.createdAt),
]);