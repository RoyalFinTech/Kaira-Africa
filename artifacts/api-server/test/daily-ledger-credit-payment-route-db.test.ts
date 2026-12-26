import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import express from "express";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { businesses, dailyLedgerEntries, db, pool, users } from "@workspace/db";
import dailyLedgerRouter from "../src/routes/daily-ledger";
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
  const business = await createBusinessForUser(user.id, { name: `CI credit payments ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const token = generateSessionToken("usr");
  await createUserSession({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000), userAgent: "kaira-credit-payment-ci", ipAddress: "127.0.0.1" });
  return { user, business, token };
}
async function start() {
  if (server) return;
  const app = express(); app.use(express.json()); app.use("/api", dailyLedgerRouter); app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server!.once("listening", resolve); server!.once("error", reject); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}
async function call(path: string, token: string, method = "GET", body?: unknown) {
  return fetch(baseUrl + path, { method, headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000) });
}
after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
  for (const id of userIds) await db.delete(businesses).where(eq(businesses.ownerId, id));
  for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  await pool.end();
});

test("credit details support linked partial and full repayments without changing the original credit", { skip: !enabled }, async () => {
  const owner = await makeOwner();
  const [credit] = await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, createdBy: owner.user.id, entryType: "debt",
    description: "Shop supplies on credit", amountMinor: 10000, balanceMinor: 10000,
    currency: "GMD", customerName: "Awa Jallow", status: "unpaid", recordedDate: new Date().toISOString().slice(0,10),
  }).returning();
  await start();

  const first = await call(`/api/daily-ledger/${credit.id}/payments`, owner.token, "POST", {
    amount: 40, paymentMethod: "cash", remarks: "First instalment",
  });
  assert.equal(first.status, 201);
  const firstPayment = await first.json() as { id: string; amount: number; entryType: string };
  assert.equal(firstPayment.amount, 40);
  assert.equal(firstPayment.entryType, "debt_payment");

  const afterFirst = await call(`/api/daily-ledger/${credit.id}/details`, owner.token);
  assert.equal(afterFirst.status, 200);
  const firstDetails = await afterFirst.json() as { debt: { amount: number; balance: number; status: string }; payments: Array<{ id: string; amount: number; remarks: string | null }>; linkedPaymentsTotal: number; remainingBalance: number };
  assert.equal(firstDetails.debt.amount, 100);
  assert.equal(firstDetails.debt.balance, 60);
  assert.equal(firstDetails.debt.status, "unpaid");
  assert.equal(firstDetails.linkedPaymentsTotal, 40);
  assert.equal(firstDetails.remainingBalance, 60);
  assert.equal(firstDetails.payments.length, 1);
  assert.equal(firstDetails.payments[0]!.id, firstPayment.id);
  assert.equal(firstDetails.payments[0]!.remarks, "First instalment");

  const overpayment = await call(`/api/daily-ledger/${credit.id}/payments`, owner.token, "POST", { amount: 61, paymentMethod: "mobile_money" });
  assert.equal(overpayment.status, 400); await overpayment.body?.cancel();

  const finalPayment = await call(`/api/daily-ledger/${credit.id}/payments`, owner.token, "POST", { amount: 60, paymentMethod: "mobile_money" });
  assert.equal(finalPayment.status, 201);
  const afterFinal = await call(`/api/daily-ledger/${credit.id}/details`, owner.token);
  const finalDetails = await afterFinal.json() as { debt: { amount: number; balance: number; status: string }; payments: unknown[]; linkedPaymentsTotal: number; remainingBalance: number };
  assert.equal(finalDetails.debt.amount, 100);
  assert.equal(finalDetails.debt.balance, 0);
  assert.equal(finalDetails.debt.status, "paid");
  assert.equal(finalDetails.linkedPaymentsTotal, 100);
  assert.equal(finalDetails.remainingBalance, 0);
  assert.equal(finalDetails.payments.length, 2);

  const repeated = await call(`/api/daily-ledger/${credit.id}/payments`, owner.token, "POST", { amount: 1, paymentMethod: "cash" });
  assert.equal(repeated.status, 400); await repeated.body?.cancel();

  const outsider = await makeOwner();
  const hidden = await call(`/api/daily-ledger/${credit.id}/details`, outsider.token);
  assert.equal(hidden.status, 404); await hidden.body?.cancel();
});
