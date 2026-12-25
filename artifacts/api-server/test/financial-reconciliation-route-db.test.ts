import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  db, pool, users, businesses, customers, transactions, dailyLedgerEntries, inventoryProducts, inventoryMovements,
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
  if (server) return;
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


test("inventory movement matching is explicit, exact, tenant-scoped and does not change stock", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const [product] = await db.insert(inventoryProducts).values({
    businessId: owner.business.id, name: "CI matching product", sku: `MATCH-${randomInt(100000,999999)}`,
    currency: "GMD", unit: "piece", quantity: 12, reorderLevel: 1,
    unitCostMinor: 200, salePriceMinor: 500,
  }).returning();
  const [ledger] = await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, entryType: "sale", description: "Legacy inventory sale",
    amountMinor: 1000, currency: "GMD", productId: product.id, quantity: 2, status: "recorded",
  }).returning();
  const [movement] = await db.insert(inventoryMovements).values({
    businessId: owner.business.id, productId: product.id, userId: owner.user.id,
    quantityDelta: -2, type: "sale", reason: "Legacy sale fixture",
  }).returning();
  const [foreignProduct] = await db.insert(inventoryProducts).values({
    businessId: outsider.business.id, name: "Other tenant product", sku: `OTHER-${randomInt(100000,999999)}`,
    currency: "GMD", unit: "piece", quantity: 3, unitCostMinor: 200, salePriceMinor: 500,
  }).returning();
  const [foreignLedger] = await db.insert(dailyLedgerEntries).values({
    businessId: outsider.business.id, entryType: "sale", description: "Other tenant sale",
    amountMinor: 500, currency: "GMD", productId: foreignProduct.id, quantity: 1, status: "recorded",
  }).returning();
  const [foreignMovement] = await db.insert(inventoryMovements).values({
    businessId: outsider.business.id, productId: foreignProduct.id, userId: outsider.user.id,
    quantityDelta: -1, type: "sale", reason: "Other tenant movement",
  }).returning();

  await startServer();
  const before = await request("inventory-movements", owner.token);
  assert.equal(before.status, 200);
  const beforeBody = await before.json() as { summary: { unlinkedLedgerSales: number; unlinkedSaleMovements: number }; ledgerSales: Array<{ status: string }> };
  assert.equal(Number(beforeBody.summary.unlinkedLedgerSales), 1);
  assert.equal(Number(beforeBody.summary.unlinkedSaleMovements), 1);
  assert.equal(beforeBody.ledgerSales[0].status, "unlinked");

  const crossTenant = await request("inventory-movements/link", owner.token, "POST", {
    ledgerEntryId: foreignLedger.id, movementId: foreignMovement.id,
    reason: "Should not cross business boundaries",
  });
  assert.equal(crossTenant.status, 404);
  await crossTenant.body?.cancel();

  const linked = await request("inventory-movements/link", owner.token, "POST", {
    ledgerEntryId: ledger.id, movementId: movement.id,
    reason: "Reviewed product and exact quantity against source sale",
  });
  assert.equal(linked.status, 201);
  const linkedBody = await linked.json() as { status: string; inventoryQuantityChanged: boolean; financialRecordsChanged: boolean };
  assert.equal(linkedBody.status, "explicitly_linked");
  assert.equal(linkedBody.inventoryQuantityChanged, false);
  assert.equal(linkedBody.financialRecordsChanged, false);

  const [linkedMovement] = await db.select().from(inventoryMovements).where(eq(inventoryMovements.id, movement.id)).limit(1);
  assert.equal(linkedMovement.dailyLedgerEntryId, ledger.id);
  const [unchangedProduct] = await db.select().from(inventoryProducts).where(eq(inventoryProducts.id, product.id)).limit(1);
  assert.equal(unchangedProduct.quantity, 12);

  const unlinked = await request(`inventory-movements/${movement.id}/unlink`, owner.token, "POST", {
    reason: "Reviewer found the source movement was not the intended sale",
  });
  assert.equal(unlinked.status, 200);
  const [reversedMovement] = await db.select().from(inventoryMovements).where(eq(inventoryMovements.id, movement.id)).limit(1);
  assert.equal(reversedMovement.dailyLedgerEntryId, null);

  const audit = await request("audit-events", owner.token);
  assert.equal(audit.status, 200);
  const auditBody = await audit.json() as { events: Array<{ eventType: string }> };
  assert.ok(auditBody.events.some(event => event.eventType === "inventory_movement_link_created"));
  assert.ok(auditBody.events.some(event => event.eventType === "inventory_movement_link_reversed"));
});
