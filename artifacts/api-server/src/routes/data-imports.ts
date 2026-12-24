import { Router, type IRouter } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, dataImportBatches, dataImportRows, customers, inventoryProducts } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";
import { BadRequestError, NotFoundError, ConflictError } from "../lib/http-errors";
import { parseCsvDocument } from "../lib/csv-import";
import { toMinorUnits } from "../lib/money";
import { SUPPORTED_CURRENCY_CODES, CURRENCY_MINOR_UNIT_EXPONENTS } from "../lib/currencies";
import { recordActivitySafely } from "../repositories/activity-logs";
import { displayName } from "../lib/display-name";

const router: IRouter = Router();
const previewInput = z.object({
  fileName: z.string().trim().min(1).max(180),
  targetType: z.enum(["customers", "inventory"]),
  csvContent: z.string().min(1),
});
const mappingInput = z.object({
  mapping: z.record(z.string(), z.string()),
});
const commitInput = z.object({ confirm: z.literal(true) });

const TARGET_FIELDS = {
  customers: ["firstName", "lastName", "email", "phone", "company", "country", "city", "status"],
  inventory: ["name", "sku", "category", "currency", "unit", "quantity", "reorderLevel", "unitCost", "salePrice"],
} as const;

function safeFileName(name: string) {
  const cleaned = name.replace(/[\\/\u0000-\u001f]/g, "_").trim();
  return cleaned.toLowerCase().endsWith(".csv") ? cleaned : `${cleaned}.csv`;
}

async function getOwnedBatch(batchId: string, businessId: string) {
  const validId = z.string().uuid().parse(batchId);
  const [batch] = await db.select().from(dataImportBatches).where(and(
    eq(dataImportBatches.id, validId),
    eq(dataImportBatches.businessId, businessId),
  )).limit(1);
  if (!batch) throw new NotFoundError("Import batch not found.");
  return batch;
}

router.get("/data-imports", requireUser, requireRole("owner", "admin", "manager"), async (req, res) => {
  const businessId = requireBusiness(req);
  const batches = await db.select().from(dataImportBatches)
    .where(eq(dataImportBatches.businessId, businessId))
    .orderBy(desc(dataImportBatches.createdAt)).limit(50);
  res.json({ batches });
});

router.post("/data-imports/preview", requireUser, requireRole("owner", "admin", "manager"), async (req, res) => {
  const businessId = requireBusiness(req);
  const input = previewInput.parse(req.body);
  if (!input.fileName.toLowerCase().endsWith(".csv")) throw new BadRequestError("Upload a CSV file with a .csv extension.");
  let parsed;
  try { parsed = parseCsvDocument(input.csvContent); }
  catch (error) { throw new BadRequestError(error instanceof Error ? error.message : "The CSV could not be read."); }

  const fileName = safeFileName(input.fileName);
  const batch = await db.transaction(async (tx) => {
    const [created] = await tx.insert(dataImportBatches).values({
      businessId,
      createdBy: req.user!.id,
      fileName,
      fileSize: parsed.byteLength,
      fileSha256: parsed.sha256,
      targetType: input.targetType,
      status: "preview",
      headers: parsed.headers,
      rowCount: parsed.rows.length,
    }).returning();
    await tx.insert(dataImportRows).values(parsed.rows.map((sourceData, index) => ({
      batchId: created.id,
      businessId,
      rowNumber: index + 2,
      sourceData,
      status: "unmapped" as const,
    })));
    return created;
  });

  res.status(201).json({
    batch: { ...batch, previewRows: parsed.rows.slice(0, 10) },
    limits: { maxBytes: 1_000_000, maxRows: 5_000, previewRows: 10 },
  });
});

router.get("/data-imports/:id", requireUser, requireRole("owner", "admin", "manager"), async (req, res) => {
  const businessId = requireBusiness(req);
  const batch = await getOwnedBatch(req.params.id as string, businessId);
  const rawPage = Number.parseInt(String(req.query.page ?? "1"), 10);
  const rawLimit = Number.parseInt(String(req.query.limit ?? "100"), 10);
  const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 100;
  const offset = (page - 1) * limit;
  const rows = await db.select().from(dataImportRows).where(and(
    eq(dataImportRows.batchId, batch.id),
    eq(dataImportRows.businessId, businessId),
  )).orderBy(dataImportRows.rowNumber).limit(limit).offset(offset);
  res.json({ batch, rows, pagination: {
    page, limit, totalRows: batch.rowCount,
    totalPages: Math.max(1, Math.ceil(batch.rowCount / limit)),
  } });
});

router.post("/data-imports/:id/validate", requireUser, requireRole("owner", "admin", "manager"), async (req, res) => {
  const businessId = requireBusiness(req);
  const batch = await getOwnedBatch(req.params.id as string, businessId);
  if (batch.status !== "preview" && batch.status !== "validated") {
    throw new ConflictError("This import can no longer be changed.");
  }
  const { mapping } = mappingInput.parse(req.body);
  const allowed = TARGET_FIELDS[batch.targetType] as readonly string[];
  const mappingEntries = Object.entries(mapping);
  if (!mappingEntries.length || mappingEntries.some(([target, source]) =>
    !allowed.includes(target) || !batch.headers.includes(source))) {
    throw new BadRequestError("Choose valid source columns for the supported Kaira fields.");
  }
  const required = batch.targetType === "customers" ? ["firstName", "lastName"] : ["name", "sku"];
  if (required.some((field) => !mapping[field])) {
    throw new BadRequestError(`Map all required fields: ${required.join(", ")}.`);
  }

  const rows = await db.select().from(dataImportRows).where(and(
    eq(dataImportRows.batchId, batch.id),
    eq(dataImportRows.businessId, businessId),
  )).orderBy(dataImportRows.rowNumber);
  const existingKeys = new Set<string>();
  if (batch.targetType === "customers") {
    const existing = await db.select({ email: customers.email, phone: customers.phone })
      .from(customers).where(eq(customers.businessId, businessId));
    for (const item of existing) {
      if (item.email) existingKeys.add(`email:${item.email.trim().toLowerCase()}`);
      if (item.phone) existingKeys.add(`phone:${item.phone.replace(/[^\d+]/g, "")}`);
    }
  } else {
    const existing = await db.select({ sku: inventoryProducts.sku })
      .from(inventoryProducts).where(eq(inventoryProducts.businessId, businessId));
    for (const item of existing) existingKeys.add(`sku:${item.sku.trim().toLowerCase()}`);
  }

  const seen = new Set<string>();
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;
  const prepared = rows.map((row) => {
    const mapped = Object.fromEntries(mappingEntries.map(([target, source]) => [target, row.sourceData[source]?.trim() ?? ""]));
    const errors: string[] = [];
    const requiredFields = required;
    for (const field of requiredFields) if (!String(mapped[field] ?? "").trim()) errors.push(`${field} is required.`);

    const duplicateKeys: string[] = [];
    if (batch.targetType === "customers") {
      const email = String(mapped.email ?? "").trim().toLowerCase();
      const phone = String(mapped.phone ?? "").replace(/[^\d+]/g, "");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("email must be a valid email address.");
      if (email) { duplicateKeys.push(`email:${email}`); mapped.email = email; }
      if (phone) { duplicateKeys.push(`phone:${phone}`); mapped.phone = phone; }
      if (String(mapped.firstName ?? "").length > 100) errors.push("firstName must be 100 characters or fewer.");
      if (String(mapped.lastName ?? "").length > 100) errors.push("lastName must be 100 characters or fewer.");
      if (email.length > 254) errors.push("email must be 254 characters or fewer.");
      if (phone && (phone.length < 5 || phone.length > 40)) errors.push("phone must contain 5 to 40 characters.");
      if (String(mapped.company ?? "").length > 160) errors.push("company must be 160 characters or fewer.");
      if (String(mapped.country ?? "").length > 100 || String(mapped.city ?? "").length > 100) errors.push("country and city must be 100 characters or fewer.");
      if (mapped.status && !["active", "inactive"].includes(String(mapped.status).toLowerCase())) errors.push("status must be active or inactive.");
      if (mapped.status) mapped.status = String(mapped.status).toLowerCase();
    } else {
      const sku = String(mapped.sku ?? "").trim().toLowerCase();
      if (String(mapped.name ?? "").length > 200) errors.push("name must be 200 characters or fewer.");
      if (sku.length > 120) errors.push("sku must be 120 characters or fewer.");
      if (String(mapped.category ?? "").length > 120 || String(mapped.unit ?? "").length > 40) errors.push("category or unit is too long.");
      duplicateKeys.push(`sku:${sku}`);
      mapped.currency = String(mapped.currency || "GMD").toUpperCase();
      const quantity = mapped.quantity === undefined || mapped.quantity === "" ? 0 : Number(mapped.quantity);
      const reorder = mapped.reorderLevel === undefined || mapped.reorderLevel === "" ? 5 : Number(mapped.reorderLevel);
      if (!Number.isSafeInteger(quantity) || quantity < 0) errors.push("quantity must be a whole number of 0 or more.");
      if (!Number.isSafeInteger(reorder) || reorder < 0) errors.push("reorderLevel must be a whole number of 0 or more.");
      const currency = String(mapped.currency ?? "GMD").toUpperCase();
      const supportedCurrency = SUPPORTED_CURRENCY_CODES.includes(currency as typeof SUPPORTED_CURRENCY_CODES[number]);
      if (!supportedCurrency) errors.push("currency must be a supported ISO 4217 currency code.");
      const exponent = supportedCurrency ? CURRENCY_MINOR_UNIT_EXPONENTS[currency as keyof typeof CURRENCY_MINOR_UNIT_EXPONENTS] : 2;
      const amountPattern = exponent === 0 ? /^\d+$/ : new RegExp("^\\d+(?:\\.\\d{1," + exponent + "})?$");
      for (const field of ["unitCost", "salePrice"]) {
        const value = mapped[field] === undefined || mapped[field] === "" ? 0 : Number(mapped[field]);
        const raw = String(mapped[field] ?? "");
        let safeMinor = false;
        if (supportedCurrency && Number.isFinite(value) && value >= 0) {
          try { safeMinor = Number.isSafeInteger(toMinorUnits(value, currency)); } catch { safeMinor = false; }
        }
        if (!Number.isFinite(value) || value < 0 || (raw && !amountPattern.test(raw)) || !safeMinor) {
          errors.push(`${field} must be a non-negative amount with no more than ${exponent} decimal places for ${currency}.`);
        }
      }
    }

    let status: "valid" | "invalid" | "duplicate" = "valid";
    if (errors.length) status = "invalid";
    else if (duplicateKeys.some((key) => existingKeys.has(key) || seen.has(key))) {
      status = "duplicate";
      errors.push("This row duplicates a record already in this business or another row in this file.");
    }
    for (const key of duplicateKeys) seen.add(key);
    if (status === "valid") validCount += 1;
    else if (status === "duplicate") duplicateCount += 1;
    else invalidCount += 1;
    return { id: row.id, mappedData: mapped, validationErrors: errors, status };
  });

  await db.transaction(async (tx) => {
    const [claimed] = await tx.update(dataImportBatches).set({
      mapping,
      status: "validated",
      validCount,
      invalidCount,
      duplicateCount,
      updatedAt: new Date(),
    }).where(and(
      eq(dataImportBatches.id, batch.id),
      eq(dataImportBatches.businessId, businessId),
      inArray(dataImportBatches.status, ["preview", "validated"]),
    )).returning({ id: dataImportBatches.id });
    if (!claimed) throw new ConflictError("This import was committed or cancelled while validation was running.");
    for (const row of prepared) {
      await tx.update(dataImportRows).set({
        mappedData: row.mappedData,
        validationErrors: row.validationErrors,
        status: row.status,
      }).where(and(
        eq(dataImportRows.id, row.id),
        eq(dataImportRows.businessId, businessId),
      ));
    }
  });

  res.json({ batchId: batch.id, rowCount: rows.length, validCount, invalidCount, duplicateCount, rows: prepared.slice(0, 100) });
});

router.post("/data-imports/:id/commit", requireUser, requireRole("owner", "admin"), async (req, res) => {
  const businessId = requireBusiness(req);
  commitInput.parse(req.body);
  const batch = await getOwnedBatch(req.params.id as string, businessId);
  if (batch.status !== "validated") throw new ConflictError("Validate this import before confirming it.");
  if (batch.validCount < 1) throw new BadRequestError("There are no valid rows to import.");


  const importedCount = await db.transaction(async (tx) => {
    // Atomically claim this batch inside the same transaction as the inserts.
    const [claimed] = await tx.update(dataImportBatches).set({
      status: "committed",
      committedAt: new Date(),
      updatedAt: new Date(),
    }).where(and(
      eq(dataImportBatches.id, batch.id),
      eq(dataImportBatches.businessId, businessId),
      eq(dataImportBatches.status, "validated"),
    )).returning({ id: dataImportBatches.id, validCount: dataImportBatches.validCount, rowCount: dataImportBatches.rowCount });
    if (!claimed) throw new ConflictError("This import was already confirmed or changed. Refresh the import history.");
    const validRows = await tx.select().from(dataImportRows).where(and(
      eq(dataImportRows.batchId, batch.id),
      eq(dataImportRows.businessId, businessId),
      eq(dataImportRows.status, "valid"),
    )).orderBy(dataImportRows.rowNumber);
    if (validRows.length !== claimed.validCount || validRows.length === 0) {
      throw new ConflictError("The validation results changed. Validate this import again.");
    }
    if (batch.targetType === "customers") {
      for (const row of validRows) {
        const data = row.mappedData ?? {};
        await tx.insert(customers).values({
          businessId,
          firstName: String(data.firstName),
          lastName: String(data.lastName),
          email: data.email ? String(data.email) : null,
          phone: data.phone ? String(data.phone) : null,
          company: data.company ? String(data.company) : null,
          country: data.country ? String(data.country) : null,
          city: data.city ? String(data.city) : null,
          status: data.status === "inactive" ? "inactive" : "active",
        });
      }
    } else {
      for (const row of validRows) {
        const data = row.mappedData ?? {};
        const currency = String(data.currency || "GMD").toUpperCase();
        await tx.insert(inventoryProducts).values({
          businessId,
          name: String(data.name),
          sku: String(data.sku).trim(),
          category: data.category ? String(data.category) : null,
          currency,
          unit: data.unit ? String(data.unit) : "unit",
          quantity: Number(data.quantity || 0),
          reorderLevel: Number(data.reorderLevel || 5),
          unitCostMinor: toMinorUnits(Number(data.unitCost || 0), currency),
          salePriceMinor: toMinorUnits(Number(data.salePrice || 0), currency),
        });
      }
    }
    await tx.update(dataImportRows).set({ status: "committed" }).where(and(
      eq(dataImportRows.batchId, batch.id),
      eq(dataImportRows.businessId, businessId),
      inArray(dataImportRows.id, validRows.map((row) => row.id)),
    ));
    return validRows.length;
  });

  await recordActivitySafely({
    businessId,
    userId: req.user!.id,
    userName: displayName(req.user!),
    action: "imported",
    entityType: "data_import",
    entityId: batch.id,
    entityName: batch.fileName,
    description: `${displayName(req.user!)} confirmed ${importedCount} ${batch.targetType} records from ${batch.fileName}.`,
    status: "success",
  });
  res.json({ batchId: batch.id, importedCount, skippedCount: batch.rowCount - importedCount, status: "committed" });
});

router.post("/data-imports/:id/cancel", requireUser, requireRole("owner", "admin", "manager"), async (req, res) => {
  const businessId = requireBusiness(req);
  const batch = await getOwnedBatch(req.params.id as string, businessId);
  if (batch.status === "committed") throw new ConflictError("A committed import cannot be cancelled.");
  const [cancelled] = await db.update(dataImportBatches).set({ status: "cancelled", updatedAt: new Date() }).where(and(
    eq(dataImportBatches.id, batch.id),
    eq(dataImportBatches.businessId, businessId),
    inArray(dataImportBatches.status, ["preview", "validated"]),
  )).returning({ id: dataImportBatches.id });
  if (!cancelled) throw new ConflictError("This import was committed or cancelled already.");
  res.status(204).end();
});

export default router;
