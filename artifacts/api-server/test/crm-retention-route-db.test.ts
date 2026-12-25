import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq, sql } from "drizzle-orm";
import { businesses, customers, db, pool, users } from "@workspace/db";
import crmRouter from "../src/routes/crm";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const databaseAcceptanceEnabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";
function phoneNumber(): string { return `87${randomInt(1_000_000, 9_999_999)}`; }
async function createTestUser() {
  const [user] = await db.insert(users).values({ phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner" }).returning({ id: users.id });
  testUserIds.push(user.id);
  return user;
}
async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken("usr");
  await createUserSession({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000), userAgent: "kaira-crm-retention-ci", ipAddress: "127.0.0.1" });
  return token;
}
async function startTestServer(): Promise<void> {
  const app = express(); app.use(express.json()); app.use("/api", crmRouter); app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server!.once("listening", resolve); server!.once("error", reject); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}
async function request(path: string, token?: string): Promise<Response> {
  return fetch(`${baseUrl}${path}`, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(10_000) });
}
function dateOnly(daysAgo: number): string { return new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10); }
function timestamp(daysAgo: number): string { return new Date(Date.now() - daysAgo * 86400000).toISOString(); }
after(async () => {
  try {
    if (server) { await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve())); server = null; }
    for (const userId of testUserIds) await db.update(users).set({ businessId: null }).where(eq(users.id, userId));
    for (const userId of testUserIds) await db.delete(businesses).where(eq(businesses.ownerId, userId));
    for (const userId of testUserIds) await db.delete(users).where(eq(users.id, userId));
  } finally { await pool.end(); }
});
test("CRM retention uses full business history, exposes link coverage, and never mixes tenants", { skip: !databaseAcceptanceEnabled }, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, { name: `CI CRM retention ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(outsiderOwner.id, { name: `CI CRM retention outsider ${randomInt(100000,999999)}`, type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul" });
  const [returningCustomer, newCustomer, neverPaidCustomer, inactiveCustomer] = await db.insert(customers).values([
    { businessId: business.id, firstName: "Returning", lastName: "Customer", status: "active", profileData: {} },
    { businessId: business.id, firstName: "New", lastName: "Customer", status: "active", profileData: {} },
    { businessId: business.id, firstName: "Never", lastName: "Paid", status: "active", profileData: {} },
    { businessId: business.id, firstName: "Inactive", lastName: "Customer", status: "inactive", profileData: {} },
  ]).returning({ id: customers.id });
  const [outsiderCustomer] = await db.insert(customers).values({ businessId: outsiderBusiness.id, firstName: "Outside", lastName: "Customer", status: "active", profileData: {} }).returning({ id: customers.id });
  await db.execute(sql`INSERT INTO transactions (business_id, customer_id, reference, amount_minor, currency, type, status, completed_at) VALUES
    (${business.id}::uuid, ${returningCustomer.id}::uuid, ${"CI-RET-OLD-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(120)}::timestamptz),
    (${business.id}::uuid, ${returningCustomer.id}::uuid, ${"CI-RET-NEW-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(5)}::timestamptz),
    (${business.id}::uuid, ${newCustomer.id}::uuid, ${"CI-NEW-1-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(5)}::timestamptz),
    (${business.id}::uuid, ${newCustomer.id}::uuid, ${"CI-NEW-2-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(2)}::timestamptz),
    (${business.id}::uuid, ${inactiveCustomer.id}::uuid, ${"CI-INACTIVE-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(200)}::timestamptz),
    (${business.id}::uuid, NULL, ${"CI-UNLINKED-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(4)}::timestamptz),
    (${business.id}::uuid, ${outsiderCustomer.id}::uuid, ${"CI-CROSS-TENANT-" + randomInt(100000,999999)}, 1000, 'GMD', 'payment', 'completed', ${timestamp(3)}::timestamptz)`);
  const token = await createSession(owner.id), outsiderToken = await createSession(outsiderOwner.id);
  await startTestServer();
  const anonymous = await request(`/api/crm/retention?startDate=${dateOnly(29)}&endDate=${dateOnly(0)}`);
  assert.equal(anonymous.status, 401); await anonymous.body?.cancel();
  const response = await request(`/api/crm/retention?startDate=${dateOnly(29)}&endDate=${dateOnly(0)}`, token);
  assert.equal(response.status, 200);
  const result = await response.json() as { period: { timezone: string }; metrics: Record<string, number>; transactionCoverage: { completedPaymentTransactions: number; linkedPaymentTransactions: number; unlinkedPaymentTransactions: number; linkedCoveragePercent: number | null }; methodology: { limitations: string[] } };
  assert.equal(result.period.timezone, "UTC");
  assert.equal(result.metrics.totalCustomers, 4);
  assert.equal(result.metrics.customersWithCompletedPayments, 3);
  assert.equal(result.metrics.customersWithPaymentInPeriod, 2);
  assert.equal(result.metrics.newPayingCustomers, 1);
  assert.equal(result.metrics.returningCustomers, 1);
  assert.equal(result.metrics.repeatPurchaseCustomers, 1);
  assert.equal(result.metrics.inactivePayingCustomers, 1);
  assert.equal(result.metrics.customersWithoutCompletedPayments, 1);
  assert.equal(result.transactionCoverage.completedPaymentTransactions, 5);
  assert.equal(result.transactionCoverage.linkedPaymentTransactions, 3);
  assert.equal(result.transactionCoverage.unlinkedPaymentTransactions, 2);
  assert.equal(result.transactionCoverage.linkedCoveragePercent, 60);
  assert.ok(result.methodology.limitations.some((item) => item.includes("churn")));
  const outsiderResponse = await request(`/api/crm/retention?startDate=${dateOnly(29)}&endDate=${dateOnly(0)}`, outsiderToken);
  assert.equal(outsiderResponse.status, 200);
  const outsiderResult = await outsiderResponse.json() as { metrics: { totalCustomers: number; customersWithCompletedPayments: number }; transactionCoverage: { completedPaymentTransactions: number } };
  assert.equal(outsiderResult.metrics.totalCustomers, 1);
  assert.equal(outsiderResult.metrics.customersWithCompletedPayments, 0);
  assert.equal(outsiderResult.transactionCoverage.completedPaymentTransactions, 0);
  const invalidDate = await request("/api/crm/retention?startDate=2026-02-31", token);
  assert.equal(invalidDate.status, 400); await invalidDate.body?.cancel();
});
