import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { businesses, db, inventoryProducts, pool, users } from "@workspace/db";
import inventoryRouter from "../src/routes/inventory";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const databaseAcceptanceEnabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

function phoneNumber() { return `87${randomInt(1_000_000, 9_999_999)}`; }

async function createTestUser(role: "owner" | "staff" = "owner", businessId?: string) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role,
    ...(businessId ? { businessId } : {}),
  }).returning({ id: users.id });
  testUserIds.push(user.id);
  return user;
}

async function createSession(userId: string) {
  const token = generateSessionToken("usr");
  await createUserSession({
    userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-inventory-product-ci", ipAddress: "127.0.0.1",
  });
  return token;
}

async function startServer() {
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

async function request(method: "PATCH", path: string, token: string, body: unknown) {
  return fetch(baseUrl + path, {
    method, headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
  });
}

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    for (const userId of testUserIds) await db.update(users).set({ businessId: null }).where(eq(users.id, userId));
    for (const userId of testUserIds) await db.delete(businesses).where(eq(businesses.ownerId, userId));
    for (const userId of testUserIds) await db.delete(users).where(eq(users.id, userId));
  } finally {
    await pool.end();
  }
});

test("inventory product edits preserve stock and currency and remain business/role scoped", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, {
    name: `CI inventory edit ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  const staff = await createTestUser("staff", business.id);
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(outsiderOwner.id, {
    name: `CI inventory outsider ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  const [product] = await db.insert(inventoryProducts).values({
    businessId: business.id, name: "Rice 25kg", sku: "RICE-25", quantity: 9,
    currency: "GMD", unit: "bag", reorderLevel: 2, unitCostMinor: 50000, salePriceMinor: 65000,
  }).returning({ id: inventoryProducts.id });
  const ownerToken = await createSession(owner.id);
  const staffToken = await createSession(staff.id);
  const outsiderToken = await createSession(outsiderOwner.id);
  await startServer();

  const updatedResponse = await request("PATCH", `/api/inventory/products/${product.id}`, ownerToken, {
    name: "Premium rice 25kg", sku: "RICE-PREMIUM-25", category: "Grains",
    reorderLevel: 4, unitCost: 520, salePrice: 700,
  });
  assert.equal(updatedResponse.status, 200);
  const updated = await updatedResponse.json() as {
    name: string; sku: string; quantity: number; currency: string; reorderLevel: number;
    unitCost: number; salePrice: number;
  };
  assert.equal(updated.name, "Premium rice 25kg");
  assert.equal(updated.sku, "RICE-PREMIUM-25");
  assert.equal(updated.quantity, 9, "editing descriptive/pricing fields must not alter stock");
  assert.equal(updated.currency, "GMD", "currency is immutable through product edits");
  assert.equal(updated.reorderLevel, 4);
  assert.equal(updated.unitCost, 520);
  assert.equal(updated.salePrice, 700);

  const [persisted] = await db.select().from(inventoryProducts).where(eq(inventoryProducts.id, product.id));
  assert.equal(persisted?.quantity, 9);
  assert.equal(persisted?.unitCostMinor, 52000);

  const staffResponse = await request("PATCH", `/api/inventory/products/${product.id}`, staffToken, { salePrice: 710 });
  assert.equal(staffResponse.status, 403);
  await staffResponse.body?.cancel();

  const outsiderResponse = await request("PATCH", `/api/inventory/products/${product.id}`, outsiderToken, { name: "Cross-business edit" });
  assert.equal(outsiderResponse.status, 404);
  await outsiderResponse.body?.cancel();

  const quantityResponse = await request("PATCH", `/api/inventory/products/${product.id}`, ownerToken, { quantity: 0 });
  assert.equal(quantityResponse.status, 400, "stock quantity must change through movement endpoints");
  await quantityResponse.body?.cancel();
});
