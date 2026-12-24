import {
  pgTable, uuid, text, integer, jsonb, timestamp, index, uniqueIndex,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./users";

export type DataImportTarget = "customers" | "inventory";
export type DataImportStatus = "preview" | "validated" | "committed" | "cancelled";
export type DataImportRowStatus = "unmapped" | "valid" | "invalid" | "duplicate" | "committed";

export const dataImportBatches = pgTable("data_import_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size").notNull(),
  fileSha256: text("file_sha256").notNull(),
  targetType: text("target_type").$type<DataImportTarget>().notNull(),
  status: text("status").$type<DataImportStatus>().notNull().default("preview"),
  headers: jsonb("headers").$type<string[]>().notNull(),
  mapping: jsonb("mapping").$type<Record<string, string>>().notNull().default({}),
  rowCount: integer("row_count").notNull().default(0),
  validCount: integer("valid_count").notNull().default(0),
  invalidCount: integer("invalid_count").notNull().default(0),
  duplicateCount: integer("duplicate_count").notNull().default(0),
  committedAt: timestamp("committed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("data_import_batches_business_created_idx").on(table.businessId, table.createdAt),
  index("data_import_batches_business_status_idx").on(table.businessId, table.status),
]);

export const dataImportRows = pgTable("data_import_rows", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: uuid("batch_id").notNull().references(() => dataImportBatches.id, { onDelete: "cascade" }),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  rowNumber: integer("row_number").notNull(),
  sourceData: jsonb("source_data").$type<Record<string, string>>().notNull(),
  mappedData: jsonb("mapped_data").$type<Record<string, unknown> | null>(),
  validationErrors: jsonb("validation_errors").$type<string[]>().notNull().default([]),
  status: text("status").$type<DataImportRowStatus>().notNull().default("unmapped"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("data_import_rows_batch_row_unique").on(table.batchId, table.rowNumber),
  index("data_import_rows_business_batch_idx").on(table.businessId, table.batchId),
]);

export type DataImportBatch = typeof dataImportBatches.$inferSelect;
export type DataImportRow = typeof dataImportRows.$inferSelect;
