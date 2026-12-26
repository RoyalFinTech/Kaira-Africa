import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { businesses, db, dailyLedgerEntries, pool, users } from "@workspace/db";
import ledgerDetailsRouter from "../src/routes/daily-ledger-details";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const userIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";
function phoneNumber() { return `86${randomInt(1_000_000, 9_999_999)}`; }
async function createUser(role: "owner" | "staff" = "owner", businessId?: string) {
  const [user] = await db.insert(users).values({ phoneCountryCode: "+220", phoneNumber: phoneNumber(), role, ...(businessId ? { businessId } : {}) }).returning({ id: users.id });
  userIds.push(user.id); return user;
}
async function tokenFor(userId: string) {
  const token = generateSessionToken("usr");
  await createUserSession({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 3600000), userAgent: "ledger-payment-ci", ipAddress: "127.0.0.1" });
  return token;
}
async function request(method: "GET" | "POST", path: string, token: string, body?: unknown) {
  return fetch(baseUrl + path, { method, headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(5000) });
}
after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
    for (const id of userIds) await db.delete(businesses).where(eq(businesses.ownerId, id));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  } finally { await pool.end(); }
});

test("credit details and partial/full payments stay linked, exact and business-scoped", { skip: !enabled }, async () => {
  const owner = await createUser();
  const business = await createBusinessForUser(owner.id, { name: `CI ledger payments ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const outsider = await createUser();
  await createBusinessForUser(outsider.id, { name: `CI ledger outsider ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const [debt] = await db.insert(dailyLedgerEntries).values({
    businessId: business.id, createdBy: owner.id, entryType: "debt", description: "Rice on credit",
    amountMinor: 10000, balanceMinor: 10000, currency: "GMD", customerName: "Test Customer",
    status: "unpaid", recordedDate: "2026-12-20",
  }).returning({ id: dailyLedgerEntries.id });
  const ownerToken = await tokenFor(owner.id);
  const outsiderToken = await tokenFor(outsider.id);
  const app = express(); app.use(express.json()); app.use("/api", ledgerDetailsRouter); app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server!.once("listening", resolve); server!.once("error", reject); });
  const address = server.address(); assert.ok(address && typeof address !== "string"); baseUrl = `http://127.0.0.1:${address.port}`;

  const first = await request("POST", `/api/daily-ledger/${debt.id}/payments`, ownerToken, { amount: 40, paymentMethod: "cash", recordedDate: "2026-12-26" });
  assert.equal(first.status, 201);
  const partial = await db.select().from(dailyLedgerEntries).where(eq(dailyLedgerEntries.id, debt.id));
  assert.equal(partial[0]?.balanceMinor, 6000);
  assert.equal(partial[0]?.status, "unpaid");

  const details = await request("GET", `/api/daily-ledger/${debt.id}/details`, ownerToken);
  assert.equal(details.status, 200);
  const detailBody = await details.json() as { paid: number; outstanding: number; payments: Array<{ relatedEntryId: string; amount: number }> };
  assert.equal(detailBody.paid, 40);
  assert.equal(detailBody.outstanding, 60);
  assert.equal(detailBody.payments.length, 1);
  assert.equal(detailBody.payments[0]?.relatedEntryId, debt.id);

  const final = await request("POST", `/api/daily-ledger/${debt.id}/payments`, ownerToken, { amount: 60, paymentMethod: "mobile_money" });
  assert.equal(final.status, 201);
  const settled = await db.select().from(dailyLedgerEntries).where(eq(dailyLedgerEntries.id, debt.id));
  assert.equal(settled[0]?.balanceMinor, 0);
  assert.equal(settled[0]?.status, "paid");

  const excess = await request("POST", `/api/daily-ledger/${debt.id}/payments`, ownerToken, { amount: 1, paymentMethod: "cash" });
  assert.equal(excess.status, 400); await excess.body?.cancel();

  const denied = await request("GET", `/api/daily-ledger/${debt.id}/details`, outsiderToken);
  assert.equal(denied.status, 404); await denied.body?.cancel();
});
