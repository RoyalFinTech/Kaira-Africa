import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import express from "express";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { businesses, dailyLedgerEntries, inventoryMovements, inventoryProducts, db, pool, users } from "@workspace/db";
import dailyLedgerRouter from "../src/routes/daily-ledger";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const databaseAcceptanceEnabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";
function phoneNumber(): string { return `86${randomInt(1_000_000, 9_999_999)}`; }
async function createTestUser() {
  const [user] = await db.insert(users).values({ phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner" }).returning({ id: users.id });
  testUserIds.push(user.id);
  return user;
}
async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken("usr");
  await createUserSession({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000), userAgent: "kaira-cash-flow-ci", ipAddress: "127.0.0.1" });
  return token;
}
async function startTestServer(): Promise<void> {
  if (server) return;
  const app = express(); app.use(express.json()); app.use("/api", dailyLedgerRouter); app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server!.once("listening", resolve); server!.once("error", reject); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}
async function request(path: string, token?: string, method = "GET", body?: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}
function dateOnly(daysAgo: number): string { return new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10); }
after(async () => {
  try {
    if (server) { await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve())); server = null; }
    for (const userId of testUserIds) await db.update(users).set({ businessId: null }).where(eq(users.id, userId));
    for (const userId of testUserIds) await db.delete(businesses).where(eq(businesses.ownerId, userId));
    for (const userId of testUserIds) await db.delete(users).where(eq(users.id, userId));
  } finally { await pool.end(); }
});
test("cash-flow actuals and baseline stay currency-partitioned and tenant-scoped", { skip: !databaseAcceptanceEnabled }, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, { name: `CI cash flow ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(outsiderOwner.id, { name: `CI cash flow outsider ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });

  await db.insert(dailyLedgerEntries).values([
    { businessId: business.id, entryType: "sale", description: "GMD cash sale", amountMinor: 10000, currency: "GMD", recordedDate: dateOnly(1), status: "recorded" },
    { businessId: business.id, entryType: "debt_payment", description: "GMD debt payment received", amountMinor: 2500, currency: "GMD", recordedDate: dateOnly(3), status: "recorded" },
    { businessId: business.id, entryType: "other_income", description: "GMD other income", amountMinor: 500, currency: "GMD", recordedDate: dateOnly(4), status: "recorded" },
    { businessId: business.id, entryType: "expense", description: "GMD expense", amountMinor: 3000, currency: "GMD", recordedDate: dateOnly(2), status: "recorded" },
    { businessId: business.id, entryType: "debt", description: "Unpaid GMD receivable", amountMinor: 9000, balanceMinor: 9000, currency: "GMD", dueDate: dateOnly(1), recordedDate: dateOnly(10), status: "unpaid" },
    { businessId: business.id, entryType: "sale", description: "SLE sale one", amountMinor: 2000, currency: "SLE", recordedDate: dateOnly(2), status: "recorded" },
    { businessId: business.id, entryType: "sale", description: "SLE sale two", amountMinor: 3000, currency: "SLE", recordedDate: dateOnly(5), status: "recorded" },
    { businessId: business.id, entryType: "expense", description: "SLE expense", amountMinor: 1000, currency: "SLE", recordedDate: dateOnly(7), status: "recorded" },
    { businessId: outsiderBusiness.id, entryType: "sale", description: "Other tenant sale", amountMinor: 100000, currency: "GMD", recordedDate: dateOnly(1), status: "recorded" },
  ]);

  const token = await createSession(owner.id);
  await startTestServer();
  const anonymous = await request(`/api/daily-ledger/cash-flow?startDate=${dateOnly(29)}&endDate=${dateOnly(0)}`);
  assert.equal(anonymous.status, 401); await anonymous.body?.cancel();

  const response = await request(`/api/daily-ledger/cash-flow?startDate=${dateOnly(29)}&endDate=${dateOnly(0)}&forecastDays=30`, token);
  assert.equal(response.status, 200);
  const result = await response.json() as { period: { calendarDays: number }; currencies: Array<{
    currency: string;
    actual: { cashInflows: number; cashOutflows: number; netCashFlow: number; inflowRecords: number; outflowRecords: number; daysWithCashActivity: number };
    receivables: { outstanding: number; overdue: number; records: number; overdueRecords: number };
    forecast: { status: string; days: number; cashInflows: number | null; cashOutflows: number | null; netCashFlow: number | null };
  }> };
  assert.equal(result.period.calendarDays, 30);
  assert.deepEqual(result.currencies.map((row) => row.currency), ["GMD", "SLE"]);

  const gmd = result.currencies.find((row) => row.currency === "GMD")!;
  assert.equal(gmd.actual.cashInflows, 130);
  assert.equal(gmd.actual.cashOutflows, 30);
  assert.equal(gmd.actual.netCashFlow, 100);
  assert.equal(gmd.actual.inflowRecords, 3);
  assert.equal(gmd.actual.outflowRecords, 1);
  assert.equal(gmd.receivables.outstanding, 90);
  assert.equal(gmd.receivables.overdue, 90);
  assert.equal(gmd.forecast.status, "baseline");
  assert.equal(gmd.forecast.cashInflows, 130);
  assert.equal(gmd.forecast.cashOutflows, 30);
  assert.equal(gmd.forecast.netCashFlow, 100);

  const sle = result.currencies.find((row) => row.currency === "SLE")!;
  assert.equal(sle.actual.cashInflows, 50);
  assert.equal(sle.actual.cashOutflows, 10);
  assert.equal(sle.actual.netCashFlow, 40);
  assert.equal(sle.forecast.status, "baseline");

  const invalidDate = await request("/api/daily-ledger/cash-flow?startDate=2026-02-31", token);
  assert.equal(invalidDate.status, 400); await invalidDate.body?.cancel();
  const tooLong = await request("/api/daily-ledger/cash-flow?startDate=2024-01-01&endDate=2026-01-01", token);
  assert.equal(tooLong.status, 400); await tooLong.body?.cancel();
});


test("Daily Ledger inventory sales create a deterministic source link without changing matching semantics", { skip: !databaseAcceptanceEnabled }, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, { name: `CI inventory link ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const [product] = await db.insert(inventoryProducts).values({
    businessId: business.id, name: "CI linked product", sku: `LINK-${randomInt(100000,999999)}`,
    currency: "GMD", unit: "piece", quantity: 10, reorderLevel: 1,
    unitCostMinor: 200, salePriceMinor: 500,
  }).returning();
  const token = await createSession(owner.id);
  await startTestServer();
  const response = await request("/api/daily-ledger", token, "POST", {
    entryType: "sale", description: "Linked inventory sale", amount: 1,
    currency: "GMD", productId: product.id, quantity: 2,
    recordedDate: dateOnly(0),
  });
  assert.equal(response.status, 201);
  const entry = await response.json() as { id: string; productId: string; quantity: number; amount: number };
  assert.equal(entry.productId, product.id);
  assert.equal(entry.quantity, 2);
  assert.equal(entry.amount, 10);

  const [movement] = await db.select().from(inventoryMovements).where(eq(inventoryMovements.dailyLedgerEntryId, entry.id)).limit(1);
  assert.ok(movement);
  assert.equal(movement.productId, product.id);
  assert.equal(movement.quantityDelta, -2);
  assert.equal(movement.type, "sale");

  const [updatedProduct] = await db.select().from(inventoryProducts).where(eq(inventoryProducts.id, product.id)).limit(1);
  assert.equal(updatedProduct.quantity, 8);
});
