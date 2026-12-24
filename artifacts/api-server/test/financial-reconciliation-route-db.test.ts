import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  db, pool, users, businesses, customers, transactions, dailyLedgerEntries,
} from "@workspace/db";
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
    name: `CI reconciliation ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  businessIds.push(business.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-phase4-reconciliation-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/api", reconciliationRouter);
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
          WHERE business_id = $1 AND reversed_at IS NULL AND created_by IS NOT NULL`,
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

test("explicit reconciliation links are exact, tenant-scoped, reversible and audited immutably", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const [customer] = await db.insert(customers).values({
    businessId: owner.business.id, firstName: "CI", lastName: "Reconciliation",
    country: "The Gambia", city: "Banjul",
  }).returning({ id: customers.id });
  const [tx] = await db.insert(transactions).values({
    businessId: owner.business.id, customerId: customer.id,
    reference: `CI-RECON-${owner.business.id}`, amountMinor: 1000,
    currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
  }).returning({ id: transactions.id });
  const [ledgerA, ledgerB] = await db.insert(dailyLedgerEntries).values([
    { businessId: owner.business.id, entryType: "sale", description: "Cash receipt A", amountMinor: 600, currency: "GMD", status: "recorded" },
    { businessId: owner.business.id, entryType: "sale", description: "Cash receipt B", amountMinor: 500, currency: "GMD", status: "recorded" },
  ]).returning({ id: dailyLedgerEntries.id });
  const [foreignLedger] = await db.insert(dailyLedgerEntries).values({
    businessId: outsider.business.id, entryType: "sale", description: "Other business",
    amountMinor: 1000, currency: "GMD", status: "recorded",
  }).returning({ id: dailyLedgerEntries.id });

  await startServer();

  const first = await request("links", owner.token, "POST", {
    transactionId: tx.id, ledgerEntryId: ledgerA.id, amountMinor: "600", reason: "Matched to signed cash receipt",
  });
  assert.equal(first.status, 201);
  const firstBody = await first.json() as { link: { id: string; amountMinor: string }; financialRecordsModified: boolean };
  assert.equal(firstBody.link.amountMinor, "600");
  assert.equal(firstBody.financialRecordsModified, false);

  const overAllocated = await request("links", owner.token, "POST", {
    transactionId: tx.id, ledgerEntryId: ledgerB.id, amountMinor: "500", reason: "Attempt to exceed transaction total",
  });
  assert.equal(overAllocated.status, 409);
  await overAllocated.body?.cancel();

  const second = await request("links", owner.token, "POST", {
    transactionId: tx.id, ledgerEntryId: ledgerB.id, amountMinor: "400", reason: "Remaining amount matched to second receipt",
  });
  assert.equal(second.status, 201);

  await assert.rejects(
    pool.query("DELETE FROM businesses WHERE id = $1", [owner.business.id]),
    /Reverse active reconciliation links before deleting this business/i,
  );

  const crossTenant = await request("links", owner.token, "POST", {
    transactionId: tx.id, ledgerEntryId: foreignLedger.id, amountMinor: "100", reason: "Cross tenant attempt",
  });
  assert.equal(crossTenant.status, 404);
  await crossTenant.body?.cancel();

  const outsiderView = await request("links", outsider.token);
  assert.equal(outsiderView.status, 200);
  const outsiderBody = await outsiderView.json() as { links: unknown[] };
  assert.equal(outsiderBody.links.length, 0);

  const events = await request("audit-events", owner.token);
  assert.equal(events.status, 200);
  const eventBody = await events.json() as { events: Array<{ eventType: string; beforeState: unknown; afterState: unknown }>; immutable: boolean };
  assert.equal(eventBody.events.length, 2);
  assert.ok(eventBody.events.every(event => event.eventType === "reconciliation_link_created" && event.afterState));
  assert.equal(eventBody.immutable, true);

  await assert.rejects(
    pool.query("UPDATE transactions SET amount_minor = 1001 WHERE id = $1", [tx.id]),
    /Reverse active reconciliation links|reconciliation/i,
  );
  await assert.rejects(
    pool.query("UPDATE daily_ledger_entries SET amount_minor = 601 WHERE id = $1", [ledgerA.id]),
    /Reverse active reconciliation links|reconciliation/i,
  );
  await assert.rejects(
    pool.query("UPDATE financial_reconciliation_links SET amount_minor = 601 WHERE id = $1", [firstBody.link.id]),
    /immutable|one-time reversal/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_reconciliation_links WHERE id = $1", [firstBody.link.id]),
    /cannot be deleted|reverse the link/i,
  );

  const reversed = await request(`links/${firstBody.link.id}/reverse`, owner.token, "POST", {
    reason: "Original receipt was entered against the wrong till",
  });
  assert.equal(reversed.status, 200);

  const auditRows = await pool.query(
    "SELECT id FROM financial_audit_events WHERE business_id = $1 ORDER BY created_at",
    [owner.business.id],
  );
  assert.equal(auditRows.rowCount, 3);
  await assert.rejects(
    pool.query("UPDATE financial_audit_events SET reason = 'tampered' WHERE id = $1", [auditRows.rows[0].id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_audit_events WHERE id = $1", [auditRows.rows[0].id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
});
