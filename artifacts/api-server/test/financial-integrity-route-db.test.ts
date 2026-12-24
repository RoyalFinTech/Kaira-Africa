import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { businesses, customers, dailyLedgerEntries, db, pool, transactions, users } from "@workspace/db";
import financialIntegrityRouter from "../src/routes/financial-integrity";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const userIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

function phoneNumber() { return `87${randomInt(1_000_000, 9_999_999)}`; }

async function createOwner() {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner",
  }).returning({ id: users.id });
  userIds.push(user.id);
  const business = await createBusinessForUser(user.id, {
    name: `CI integrity ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-financial-integrity-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function createStaff(businessId: string) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "staff", businessId,
  }).returning({ id: users.id });
  userIds.push(user.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-financial-integrity-ci", ipAddress: "127.0.0.1",
  });
  return token;
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/api", financialIntegrityRouter);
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

async function request(token?: string) {
  return fetch(`${baseUrl}/api/audit-reconciliation/integrity`, {
    headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(10_000),
  });
}

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) =>
      server!.close(error => error ? reject(error) : resolve()));
    for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
    for (const id of userIds) await db.delete(businesses).where(eq(businesses.ownerId, id));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  } finally {
    await pool.end();
  }
});

test("financial integrity endpoint enforces auth, owner/admin role and business tenant isolation", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const staffToken = await createStaff(owner.business.id);
  const [customer] = await db.insert(customers).values({
    businessId: owner.business.id, firstName: "CI", lastName: "Integrity",
    country: "The Gambia", city: "Banjul",
  }).returning({ id: customers.id });
  const createdAt = new Date();

  await db.insert(transactions).values([
    {
      businessId: owner.business.id, reference: `CI-INTEGRITY-A-${owner.business.id}`,
      amountMinor: 12500, currency: "GMD", type: "payment", status: "completed",
      paymentMethod: "cash", customerId: customer.id, createdAt,
    },
    {
      businessId: owner.business.id, reference: `CI-INTEGRITY-B-${owner.business.id}`,
      amountMinor: 12500, currency: "GMD", type: "payment", status: "completed",
      paymentMethod: "cash", customerId: customer.id, createdAt: new Date(createdAt.getTime() + 60_000),
    },
    {
      businessId: outsider.business.id, reference: `CI-INTEGRITY-OUT-${outsider.business.id}`,
      amountMinor: 999999, currency: "USD", type: "payment", status: "completed",
      paymentMethod: "cash", createdAt,
    },
  ]);
  await db.insert(dailyLedgerEntries).values([
    {
      businessId: owner.business.id, entryType: "sale", description: "Owner ledger row",
      amountMinor: 12500, currency: "GMD", status: "recorded",
    },
    {
      businessId: outsider.business.id, entryType: "sale", description: "Outsider ledger row",
      amountMinor: 999999, currency: "USD", status: "recorded",
    },
  ]);

  await startServer();
  const anonymous = await request();
  assert.equal(anonymous.status, 401);
  await anonymous.body?.cancel();

  const staff = await request(staffToken);
  assert.equal(staff.status, 403);
  await staff.body?.cancel();

  const response = await request(owner.token);
  assert.equal(response.status, 200);
  const report = await response.json() as {
    transactionCount: number;
    ledgerEntryCount: number;
    transactionTotalsByCurrency: Array<{ currency: string; amountMinor: string }>;
    ledgerTotalsByCurrency: Array<{ currency: string; amountMinor: string }>;
    duplicatePaymentCandidates: Array<{ transactionIds: string[]; references: string[] }>;
    scanCoverage: { totalsAreComplete: boolean; transactionScanTruncated: boolean; ledgerScanTruncated: boolean };
    safeguards: { financialRecordsModified: boolean; transactionToLedgerMatchingEnabled: boolean };
  };
  assert.equal(report.transactionCount, 2);
  assert.equal(report.ledgerEntryCount, 1);
  assert.deepEqual(report.transactionTotalsByCurrency, [{ currency: "GMD", amountMinor: "25000" }]);
  assert.deepEqual(report.ledgerTotalsByCurrency, [{ currency: "GMD", amountMinor: "12500" }]);
  assert.equal(report.duplicatePaymentCandidates.length, 1);
  assert.ok(report.duplicatePaymentCandidates.every(candidate =>
    candidate.references.every(reference => reference.includes(owner.business.id))));
  assert.equal(report.scanCoverage.totalsAreComplete, true);
  assert.equal(report.scanCoverage.transactionScanTruncated, false);
  assert.equal(report.scanCoverage.ledgerScanTruncated, false);
  assert.equal(report.safeguards.financialRecordsModified, false);
  assert.equal(report.safeguards.transactionToLedgerMatchingEnabled, false);
});
