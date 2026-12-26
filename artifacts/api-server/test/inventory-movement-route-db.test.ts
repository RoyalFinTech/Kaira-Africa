import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import express from "express";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { businesses, dailyLedgerEntries, db, inventoryMovements, inventoryProducts, pool, users } from "@workspace/db";
import inventoryRouter from "../src/routes/inventory";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const userIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";
const phone = () => `87${randomInt(1_000_000, 9_999_999)}`;

async function makeOwner() {
  const [user] = await db.insert(users).values({ phoneCountryCode: "+220", phoneNumber: phone(), role: "owner" }).returning({ id: users.id });
  userIds.push(user.id);
  const business = await createBusinessForUser(user.id, {
    name: `CI inventory movement ${randomInt(100000, 999999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-inventory-movement-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function start() {
  if (server) return;
  const app = express();
  app.use(express.json());
  app.use("/api", inventoryRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server!.once("listening", resolve);
    server!.once("error", reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}

async function call(path: string, token: string, method = "GET", body?: unknown) {
  return fetch(baseUrl + path, {
    method,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
  });
}

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
  for (const id of userIds) await db.delete(businesses).where(eq(businesses.ownerId, id));
  for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  await pool.end();
});

test("inventory movement history records write-offs and linked returns without inventing sales", { skip: !enabled }, async () => {
  const owner = await makeOwner();
  const outsider = await makeOwner();
  const [product] = await db.insert(inventoryProducts).values({
    businessId: owner.business.id, name: "Rice 25kg", sku: "RICE-MOVE-CI",
    quantity: 6, currency: "GMD", unit: "bag", reorderLevel: 2,
    unitCostMinor: 50000, salePriceMinor: 65000,
  }).returning();
  const today = new Date().toISOString().slice(0, 10);
  const [sale] = await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, createdBy: owner.user.id, entryType: "sale",
    description: "Four bags sold", amountMinor: 260000, currency: "GMD",
    productId: product.id, quantity: 4, status: "recorded", recordedDate: today,
  }).returning();
  await db.insert(inventoryMovements).values({
    businessId: owner.business.id, productId: product.id, userId: owner.user.id,
    quantityDelta: -4, type: "sale", reason: "Four bags sold",
    dailyLedgerEntryId: sale.id, movementDate: today,
  });
  await start();

  const details = await call(`/api/inventory/products/${product.id}/details`, owner.token);
  assert.equal(details.status, 200);
  const initial = await details.json() as { product: { quantity: number }; returnableSales: Array<{ id: string; remainingQuantity: number }> };
  assert.equal(initial.product.quantity, 6);
  assert.equal(initial.returnableSales[0]?.id, sale.id);
  assert.equal(initial.returnableSales[0]?.remainingQuantity, 4);

  const damaged = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "damaged", quantity: 2, movementDate: today, reason: "Broken during handling",
  });
  assert.equal(damaged.status, 201);
  const damagedBody = await damaged.json() as { movement: { type: string; quantityDelta: number; userId: string; movementDate: string } };
  assert.equal(damagedBody.movement.type, "damaged");
  assert.equal(damagedBody.movement.quantityDelta, -2);
  assert.equal(damagedBody.movement.userId, owner.user.id);
  assert.equal(damagedBody.movement.movementDate, today);

  const expired = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "expired", quantity: 1, movementDate: today, reason: "Expiry date passed",
  });
  assert.equal(expired.status, 201);

  const lost = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "lost", quantity: 1, movementDate: today, reason: "Missing during stock count",
  });
  assert.equal(lost.status, 201);

  const returned = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "return", quantity: 3, movementDate: today,
    relatedDailyLedgerEntryId: sale.id, reason: "Customer returned unopened bags",
  });
  assert.equal(returned.status, 201);
  const returnedBody = await returned.json() as { movement: { type: string; quantityDelta: number; relatedDailyLedgerEntryId: string } };
  assert.equal(returnedBody.movement.type, "return");
  assert.equal(returnedBody.movement.quantityDelta, 3);
  assert.equal(returnedBody.movement.relatedDailyLedgerEntryId, sale.id);

  const overReturn = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "return", quantity: 2, relatedDailyLedgerEntryId: sale.id,
  });
  assert.equal(overReturn.status, 400);
  await overReturn.body?.cancel();

  const directSale = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "sale", quantity: 1,
  });
  assert.equal(directSale.status, 400);
  await directSale.body?.cancel();

  const belowZero = await call(`/api/inventory/products/${product.id}/movements`, owner.token, "POST", {
    type: "lost", quantity: 100, reason: "Should not be possible",
  });
  assert.equal(belowZero.status, 400);
  await belowZero.body?.cancel();

  const finalDetails = await call(`/api/inventory/products/${product.id}/details`, owner.token);
  const finalBody = await finalDetails.json() as {
    product: { quantity: number };
    movements: Array<{ type: string; quantityDelta: number; recordedByName: string | null }>;
    returnableSales: Array<{ remainingQuantity: number }>;
  };
  assert.equal(finalBody.product.quantity, 5, "6 remaining after sale - 2 damaged - 1 expired - 1 lost + 3 returned = 5");
  assert.equal(finalBody.returnableSales[0]?.remainingQuantity, 1);
  assert.ok(finalBody.movements.some(item => item.type === "damaged" && item.quantityDelta === -2));
  assert.ok(finalBody.movements.some(item => item.type === "expired" && item.quantityDelta === -1));
  assert.ok(finalBody.movements.some(item => item.type === "lost" && item.quantityDelta === -1));
  assert.ok(finalBody.movements.some(item => item.type === "return" && item.quantityDelta === 3));
  assert.ok(finalBody.movements.every(item => item.recordedByName));

  const hidden = await call(`/api/inventory/products/${product.id}/details`, outsider.token);
  assert.equal(hidden.status, 404);
  await hidden.body?.cancel();
});
