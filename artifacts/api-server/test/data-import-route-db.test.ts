import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { and, count, eq } from "drizzle-orm";
import { db, pool, businesses, customers, inventoryProducts, users, dataImportBatches } from "@workspace/db";
import dataImportsRouter from "../src/routes/data-imports";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const userIds: string[] = [];
const businessIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

function phoneNumber() { return `87${randomInt(1_000_000, 9_999_999)}`; }
async function makeOwner() {
  const [user] = await db.insert(users).values({ phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner" }).returning({ id: users.id });
  userIds.push(user.id);
  const business = await createBusinessForUser(user.id, {
    name: `CI import ${randomInt(100_000, 999_999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  businessIds.push(business.id);
  const token = generateSessionToken("usr");
  await createUserSession({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000), userAgent: "kaira-import-ci", ipAddress: "127.0.0.1" });
  return { user, business, token };
}
async function startServer() {
  if (server) return;
  const app = express();
  app.use(express.json({ limit: "7mb" }));
  app.use("/api", dataImportsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server!.once("listening", resolve); server!.once("error", reject); });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}
async function request(method: "GET" | "POST", path: string, token: string, body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    for (const businessId of businessIds) await db.delete(businesses).where(eq(businesses.id, businessId));
    for (const userId of userIds) await db.delete(users).where(eq(users.id, userId));
  } finally { await pool.end(); }
});

test("CSV import stays staged, is business-scoped, flags invalid/duplicate rows and requires one explicit commit", { skip: !enabled }, async () => {
  const owner = await makeOwner();
  const outsider = await makeOwner();
  await startServer();

  const csvContent = "first_name,last_name,email\nAda,Lovelace,ada@example.test\n,Missing,missing@example.test\nAda,Duplicate,ada@example.test";
  const previewResponse = await request("POST", "/api/data-imports/preview", owner.token, {
    fileName: "customers.csv", targetType: "customers", csvContent,
  });
  assert.equal(previewResponse.status, 201);
  const preview = await previewResponse.json() as { batch: { id: string; rowCount: number; status: string } };
  assert.equal(preview.batch.rowCount, 3);
  assert.equal(preview.batch.status, "preview");

  const before = await db.select({ total: count() }).from(customers).where(eq(customers.businessId, owner.business.id));
  assert.equal(Number(before[0]?.total ?? 0), 0);

  const outsiderRead = await request("GET", `/api/data-imports/${preview.batch.id}`, outsider.token);
  assert.equal(outsiderRead.status, 404);

  const validateResponse = await request("POST", `/api/data-imports/${preview.batch.id}/validate`, owner.token, {
    mapping: { firstName: "first_name", lastName: "last_name", email: "email" },
  });
  assert.equal(validateResponse.status, 200);
  const validation = await validateResponse.json() as { validCount: number; invalidCount: number; duplicateCount: number };
  assert.equal(validation.validCount, 1);
  assert.equal(validation.invalidCount, 1);
  assert.equal(validation.duplicateCount, 1);

  const stillStaged = await db.select({ total: count() }).from(customers).where(eq(customers.businessId, owner.business.id));
  assert.equal(Number(stillStaged[0]?.total ?? 0), 0);

  const commitResponse = await request("POST", `/api/data-imports/${preview.batch.id}/commit`, owner.token, { confirm: true });
  assert.equal(commitResponse.status, 200);
  const committed = await commitResponse.json() as { importedCount: number; skippedCount: number; status: string };
  assert.deepEqual(committed, { batchId: preview.batch.id, importedCount: 1, skippedCount: 2, status: "committed" });

  const afterCommit = await db.select({ total: count() }).from(customers).where(eq(customers.businessId, owner.business.id));
  assert.equal(Number(afterCommit[0]?.total ?? 0), 1);
  const batch = await db.select().from(dataImportBatches).where(and(eq(dataImportBatches.id, preview.batch.id), eq(dataImportBatches.businessId, owner.business.id)));
  assert.equal(batch[0]?.status, "committed");

  const replay = await request("POST", `/api/data-imports/${preview.batch.id}/commit`, owner.token, { confirm: true });
  assert.equal(replay.status, 409);
});

test("inventory import preserves currency and exact minor-unit values", { skip: !enabled }, async () => {
  const owner = await makeOwner();
  await startServer();
  const previewResponse = await request("POST", "/api/data-imports/preview", owner.token, {
    fileName: "inventory.csv",
    targetType: "inventory",
    csvContent: "product_name,sku,quantity,currency,unit_cost,sale_price\nLaptop,SKU-CI-001,3,GMD,12.34,20.50",
  });
  assert.equal(previewResponse.status, 201);
  const preview = await previewResponse.json() as { batch: { id: string } };
  const validation = await request("POST", `/api/data-imports/${preview.batch.id}/validate`, owner.token, {
    mapping: { name: "product_name", sku: "sku", quantity: "quantity", currency: "currency", unitCost: "unit_cost", salePrice: "sale_price" },
  });
  assert.equal(validation.status, 200);
  const result = await validation.json() as { validCount: number; invalidCount: number };
  assert.equal(result.validCount, 1);
  assert.equal(result.invalidCount, 0);
  const commit = await request("POST", `/api/data-imports/${preview.batch.id}/commit`, owner.token, { confirm: true });
  assert.equal(commit.status, 200);
  const [product] = await db.select().from(inventoryProducts).where(and(
    eq(inventoryProducts.businessId, owner.business.id),
    eq(inventoryProducts.sku, "SKU-CI-001"),
  ));
  assert.ok(product);
  assert.equal(product.currency, "GMD");
  assert.equal(product.quantity, 3);
  assert.equal(product.unitCostMinor, 1234);
  assert.equal(product.salePriceMinor, 2050);
});

test("inventory import validates zero- and three-decimal currencies without losing minor units", { skip: !enabled }, async () => {
  const owner = await makeOwner();
  await startServer();
  const previewResponse = await request("POST", "/api/data-imports/preview", owner.token, {
    fileName: "african-currencies.csv",
    targetType: "inventory",
    csvContent: "product_name,sku,quantity,currency,unit_cost,sale_price\\nCFA product,SKU-CI-XOF,2,XOF,125,150\\nDinar product,SKU-CI-TND,2,TND,125.125,150.375",
  });
  assert.equal(previewResponse.status, 201);
  const preview = await previewResponse.json() as { batch: { id: string } };
  const validation = await request("POST", `/api/data-imports/${preview.batch.id}/validate`, owner.token, {
    mapping: { name: "product_name", sku: "sku", quantity: "quantity", currency: "currency", unitCost: "unit_cost", salePrice: "sale_price" },
  });
  assert.equal(validation.status, 200);
  const result = await validation.json() as { validCount: number; invalidCount: number };
  assert.equal(result.validCount, 2);
  assert.equal(result.invalidCount, 0);
  const commit = await request("POST", `/api/data-imports/${preview.batch.id}/commit`, owner.token, { confirm: true });
  assert.equal(commit.status, 200);
  const [xof] = await db.select().from(inventoryProducts).where(and(eq(inventoryProducts.businessId, owner.business.id),eq(inventoryProducts.sku,"SKU-CI-XOF")));
  const [tnd] = await db.select().from(inventoryProducts).where(and(eq(inventoryProducts.businessId, owner.business.id),eq(inventoryProducts.sku,"SKU-CI-TND")));
  assert.ok(xof && tnd);
  assert.equal(xof.unitCostMinor,125);
  assert.equal(xof.salePriceMinor,150);
  assert.equal(tnd.unitCostMinor,125125);
  assert.equal(tnd.salePriceMinor,150375);
});
