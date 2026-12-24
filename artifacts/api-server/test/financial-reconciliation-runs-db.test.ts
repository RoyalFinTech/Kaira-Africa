import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool, users, businesses, transactions, dailyLedgerEntries } from "@workspace/db";
import reviewWorkflowRouter from "../src/routes/financial-review-workflow";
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
    name: `CI reconciliation run ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  businessIds.push(business.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-phase4-run-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function startServer() {
  const app = express();
  app.use(express.json());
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
    for (const id of userIds) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
    for (const id of businessIds) await db.delete(businesses).where(eq(businesses.id, id));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  } finally {
    await pool.end();
  }
});

test("reconciliation runs retain immutable point-in-time snapshots and audit events", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const [tx] = await db.insert(transactions).values({
    businessId: owner.business.id, reference: `CI-RUN-${owner.business.id}`,
    amountMinor: 12500, currency: "GMD", type: "payment",
    status: "completed", paymentMethod: "cash",
  }).returning({ id: transactions.id });
  await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, entryType: "sale", description: "Run snapshot ledger",
    amountMinor: 10000, currency: "GMD", status: "recorded",
  });
  await startServer();

  const created = await request("runs", owner.token, "POST");
  assert.equal(created.status, 201);
  const createdBody = await created.json() as {
    run: { id: string; methodVersion: string; statusSnapshot: { byCurrency: Array<{ source: string; currency: string; status: string }> }; integritySnapshot: { transactionCount: number; riskFlags: unknown[] } };
    financialSourceRecordsModified: boolean;
  };
  const runId = createdBody.run.id;
  assert.equal(createdBody.run.methodVersion, "phase4-reconciliation-2");
  assert.ok(createdBody.run.statusSnapshot.byCurrency.some(row => row.source === "transaction" && row.currency === "GMD" && row.status === "unmatched"));
  assert.equal(createdBody.run.integritySnapshot.transactionCount, 1);
  assert.equal(createdBody.financialSourceRecordsModified, false);

  const ownerRuns = await request("runs", owner.token);
  const ownerRunsBody = await ownerRuns.json() as { runs: Array<{ id: string }> };
  assert.equal(ownerRunsBody.runs.length, 1);
  assert.equal(ownerRunsBody.runs[0].id, runId);

  const outsiderRuns = await request("runs", outsider.token);
  const outsiderRunsBody = await outsiderRuns.json() as { runs: unknown[] };
  assert.equal(outsiderRunsBody.runs.length, 0);

  const audit = await pool.query(
    "SELECT event_type, entity_type, entity_id FROM financial_audit_events WHERE business_id = $1",
    [owner.business.id],
  );
  assert.ok(audit.rows.some(row =>
    row.event_type === "reconciliation_run_created" &&
    row.entity_type === "reconciliation_run" &&
    row.entity_id === runId));

  await assert.rejects(
    pool.query("UPDATE financial_reconciliation_runs SET method_version = 'tampered' WHERE id = $1", [runId]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_reconciliation_runs WHERE id = $1", [runId]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );

  const sourceState = await pool.query(
    "SELECT amount_minor::text AS amount_minor, status FROM transactions WHERE business_id = $1 AND id = $2",
    [owner.business.id, tx.id],
  );
  assert.equal(sourceState.rows[0].amount_minor, "12500");
  assert.equal(sourceState.rows[0].status, "completed");
});
