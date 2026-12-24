import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  db, pool, users, businesses, customers, transactions, dailyLedgerEntries,
} from "@workspace/db";
import reviewWorkflowRouter from "../src/routes/financial-review-workflow";
import reconciliationRouter from "../src/routes/financial-reconciliation";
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

async function createOwner() {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner",
  }).returning({ id: users.id });
  userIds.push(user.id);
  const business = await createBusinessForUser(user.id, {
    name: `CI review workflow ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  businessIds.push(business.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-phase4-review-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/api", reconciliationRouter);
  app.use("/api", reviewWorkflowRouter);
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

async function request(path: string, token: string, method = "GET", body?: unknown) {
  return fetch(`${baseUrl}/api/audit-reconciliation/${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) =>
      server!.close(error => error ? reject(error) : resolve()));
    for (const businessId of businessIds) {
      await pool.query(
        `UPDATE financial_reconciliation_links
            SET reversed_at = now(), reversed_by = created_by,
                reversal_reason = 'CI fixture cleanup'
          WHERE business_id = $1 AND reversed_at IS NULL`,
        [businessId],
      );
    }
    for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
    for (const id of businessIds) await db.delete(businesses).where(eq(businesses.id, id));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  } finally {
    await pool.end();
  }
});

test("duplicate candidate decisions are revalidated, append-only and tenant-scoped; status totals use explicit links", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const [customer] = await db.insert(customers).values({
    businessId: owner.business.id, firstName: "CI", lastName: "Review",
    country: "The Gambia", city: "Banjul",
  }).returning({ id: customers.id });
  const createdAt = new Date();
  const [candidateA, candidateB, unrelated] = await db.insert(transactions).values([
    {
      businessId: owner.business.id, customerId: customer.id,
      reference: `CI-REVIEW-A-${owner.business.id}`, amountMinor: 1000,
      currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
      createdAt,
    },
    {
      businessId: owner.business.id, customerId: customer.id,
      reference: `CI-REVIEW-B-${owner.business.id}`, amountMinor: 1000,
      currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
      createdAt: new Date(createdAt.getTime() + 60_000),
    },
    {
      businessId: owner.business.id, customerId: customer.id,
      reference: `CI-REVIEW-C-${owner.business.id}`, amountMinor: 1500,
      currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
      createdAt: new Date(createdAt.getTime() + 120_000),
    },
  ]).returning({ id: transactions.id });
  const [invalidReference] = await db.insert(transactions).values({
    businessId: owner.business.id, customerId: null,
    reference: `   `, amountMinor: 100, currency: "GMD",
    type: "payment", status: "completed", paymentMethod: "cash",
    createdAt: new Date(createdAt.getTime() + 180_000),
  }).returning({ id: transactions.id });
  const [ledgerA, ledgerB, ledgerC] = await db.insert(dailyLedgerEntries).values([
    { businessId: owner.business.id, entryType: "sale", description: "Matched till A", amountMinor: 600, currency: "GMD", status: "recorded" },
    { businessId: owner.business.id, entryType: "sale", description: "Matched till B", amountMinor: 400, currency: "GMD", status: "recorded" },
    { businessId: owner.business.id, entryType: "sale", description: "Partial till C", amountMinor: 1000, currency: "GMD", status: "recorded" },
  ]).returning({ id: dailyLedgerEntries.id });
  const [invalidDescription] = await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, entryType: "sale", description: "   ",
    amountMinor: 100, currency: "GMD", status: "recorded",
  }).returning({ id: dailyLedgerEntries.id });
  await db.insert(dailyLedgerEntries).values({
    businessId: outsider.business.id, entryType: "sale", description: "Other tenant",
    amountMinor: 500, currency: "USD", status: "recorded",
  });

  await startServer();

  const linkA = await request("links", owner.token, "POST", {
    transactionId: candidateA.id, ledgerEntryId: ledgerA.id, amountMinor: "600", reason: "Matched first receipt",
  });
  assert.equal(linkA.status, 201);
  const linkB = await request("links", owner.token, "POST", {
    transactionId: candidateA.id, ledgerEntryId: ledgerB.id, amountMinor: "400", reason: "Matched second receipt",
  });
  assert.equal(linkB.status, 201);
  const linkC = await request("links", owner.token, "POST", {
    transactionId: unrelated.id, ledgerEntryId: ledgerC.id, amountMinor: "400", reason: "Partial allocation for status report",
  });
  assert.equal(linkC.status, 201);

  const status = await request("status", owner.token);
  assert.equal(status.status, 200);
  const statusBody = await status.json() as {
    byCurrency: Array<{ source: string; currency: string; status: string; recordCount: string; allocatedMinor: string; outstandingMinor: string }>;
    safeguards: { matchingRequiresExplicitLink: boolean; currencyConversionApplied: boolean; financialSourceRecordsModified: boolean };
  };
  const transactionMatched = statusBody.byCurrency.find(row => row.source === "transaction" && row.currency === "GMD" && row.status === "matched");
  const transactionPartial = statusBody.byCurrency.find(row => row.source === "transaction" && row.currency === "GMD" && row.status === "partially_matched");
  const transactionUnmatched = statusBody.byCurrency.find(row => row.source === "transaction" && row.currency === "GMD" && row.status === "unmatched");
  assert.equal(transactionMatched?.recordCount, "1");
  assert.equal(transactionPartial?.recordCount, "1");
  assert.equal(transactionUnmatched?.recordCount, "1");
  assert.equal(statusBody.byCurrency.find(row => row.source === "transaction" && row.currency === "GMD" && row.status === "exception")?.recordCount, "1");
  assert.equal(statusBody.byCurrency.find(row => row.source === "ledger" && row.currency === "GMD" && row.status === "exception")?.recordCount, "1");
  assert.equal(transactionPartial?.allocatedMinor, "400");
  assert.equal(transactionPartial?.outstandingMinor, "1100");
  assert.equal(statusBody.safeguards.matchingRequiresExplicitLink, true);
  assert.equal(statusBody.safeguards.currencyConversionApplied, false);
  assert.equal(statusBody.safeguards.financialSourceRecordsModified, false);

  const available = await request("available-sources", owner.token);
  assert.equal(available.status, 200);
  const availableBody = await available.json() as {
    transactions: Array<{ id: string; remainingMinor: string }>;
    ledgerEntries: Array<{ id: string; remainingMinor: string }>;
    coverage: { limitPerSource: number };
  };
  assert.equal(availableBody.coverage.limitPerSource, 250);
  assert.ok(!availableBody.transactions.some(row => row.id === candidateA.id));
  assert.ok(!availableBody.transactions.some(row => row.id === invalidReference.id));
  assert.ok(availableBody.ledgerEntries.some(row => row.id === ledgerC.id && row.remainingMinor === "600"));
  assert.ok(!availableBody.ledgerEntries.some(row => row.id === invalidDescription.id));

  const review = await request("duplicate-reviews", owner.token, "POST", {
    transactionIds: [candidateA.id, candidateB.id],
    decision: "not_duplicate",
    reason: "The operator confirmed these are separate receipts.",
  });
  assert.equal(review.status, 201);
  const reviewBody = await review.json() as { review: { id: string; decision: string }; duplicateAutomaticallyDeclared: boolean; financialRecordsModified: boolean };
  assert.equal(reviewBody.review.decision, "not_duplicate");
  assert.equal(reviewBody.duplicateAutomaticallyDeclared, false);
  assert.equal(reviewBody.financialRecordsModified, false);

  const invalidPair = await request("duplicate-reviews", owner.token, "POST", {
    transactionIds: [candidateA.id, unrelated.id],
    decision: "confirmed_duplicate",
    reason: "This pair does not satisfy the exact candidate rule.",
  });
  assert.equal(invalidPair.status, 409);
  await invalidPair.body?.cancel();

  const outsiderReviews = await request("duplicate-reviews", outsider.token);
  assert.equal(outsiderReviews.status, 200);
  const outsiderBody = await outsiderReviews.json() as { reviews: unknown[] };
  assert.equal(outsiderBody.reviews.length, 0);

  const reviews = await request("duplicate-reviews", owner.token);
  const reviewsBody = await reviews.json() as { reviews: Array<{ id: string; decision: string }> };
  assert.equal(reviewsBody.reviews.length, 1);
  assert.equal(reviewsBody.reviews[0].decision, "not_duplicate");

  const audit = await request("audit-events", owner.token);
  const auditBody = await audit.json() as { events: Array<{ eventType: string; entityType: string }> };
  assert.ok(auditBody.events.some(event =>
    event.eventType === "duplicate_candidate_reviewed" && event.entityType === "duplicate_candidate"));

  await assert.rejects(
    pool.query("UPDATE financial_duplicate_reviews SET reason = 'tampered' WHERE id = $1", [reviewBody.review.id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_duplicate_reviews WHERE id = $1", [reviewBody.review.id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
});
