import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool, users, businesses, transactions, dailyLedgerEntries, reportExportEvents } from "@workspace/db";
import runsRouter from "../src/routes/financial-reconciliation-runs";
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
  app.use("/api", runsRouter);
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

async function request(path: string, token: string, method = "GET") {
  return fetch(`${baseUrl}/api/audit-reconciliation/${path}`, {
    method,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    ...(method === "POST" ? { body: "{}", headers: { Accept: "application/json", Authorization: `Bearer ${token}`, "Content-Type": "application/json" } } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) =>
      server!.close(error => error ? reject(error) : resolve()));
    if (enabled) {
      // Export history is intentionally append-only. Preserve the owner/business
      // fixture that owns those events instead of attempting a cascading delete
      // that the database correctly rejects; the CI database is ephemeral.
      const retained = await db.select({ businessId: reportExportEvents.businessId }).from(reportExportEvents);
      const retainedBusinessIds = new Set(retained.map(row => row.businessId));
      const retainedUserIds = new Set<string>();
      for (const id of businessIds) {
        if (retainedBusinessIds.has(id)) {
          const owner = await db.select({ id: users.id }).from(users).where(eq(users.businessId, id));
          for (const row of owner) retainedUserIds.add(row.id);
        }
      }
      for (const id of userIds) {
        if (!retainedUserIds.has(id)) await db.update(users).set({ businessId: null }).where(eq(users.id, id));
      }
      for (const id of businessIds) {
        if (!retainedBusinessIds.has(id)) await db.delete(businesses).where(eq(businesses.id, id));
      }
      for (const id of userIds) {
        if (!retainedUserIds.has(id)) await db.delete(users).where(eq(users.id, id));
      }
    }
  } finally {
    await pool.end();
  }
});

test("reconciliation snapshots and risk indicators are immutable and tenant-scoped", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  await db.insert(transactions).values([
    {
      businessId: owner.business.id, reference: "CI-RUN-VALID-A", amountMinor: 1000,
      currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
    },
    {
      businessId: owner.business.id, reference: " ", amountMinor: 0,
      currency: "GMD", type: "payment", status: "completed", paymentMethod: "cash",
    },
  ]);
  await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, entryType: "sale", description: "Valid ledger",
    amountMinor: 1000, currency: "GMD", status: "recorded",
  });
  await db.insert(transactions).values({
    businessId: outsider.business.id, reference: "CI-OUTSIDE",
    amountMinor: 900000, currency: "USD", type: "payment",
    status: "completed", paymentMethod: "cash",
  });

  await startServer();
  const liveRisk = await request("risk-flags", owner.token);
  assert.equal(liveRisk.status, 200);
  const riskBody = await liveRisk.json() as { riskFlags: Array<{ code: string; count: number }>; safeguards: { businessScoped: boolean; sourceRecordsModified: boolean } };
  assert.equal(riskBody.safeguards.businessScoped, true);
  assert.equal(riskBody.safeguards.sourceRecordsModified, false);
  assert.equal(riskBody.riskFlags.find(flag => flag.code === "invalid_source_fields")?.count, 1);

  const created = await request("runs", owner.token, "POST");
  assert.equal(created.status, 201);
  const createdBody = await created.json() as { run: { id: string; statusSnapshot: { byCurrency: Array<{ currency: string }> }; integritySnapshot: { riskFlags: Array<{ code: string; count: number }>; sourceCoverage: Array<{ source: string; recordCount: string }>; contentHash: string; reportType: string } }; sourceRecordsModified: boolean };
  assert.equal(createdBody.sourceRecordsModified, false);
  assert.ok(createdBody.run.statusSnapshot.byCurrency.every(row => row.currency === "GMD"));
  assert.equal(createdBody.run.integritySnapshot.riskFlags.find(flag => flag.code === "invalid_source_fields")?.count, 1);
  assert.equal(createdBody.run.integritySnapshot.reportType, "unified_operational_audit");
  assert.match(createdBody.run.integritySnapshot.contentHash, /^[a-f0-9]{64}$/);
  const coverage = createdBody.run.integritySnapshot.sourceCoverage;
  assert.ok(coverage.some(source => source.source === "transactions" && source.recordCount === "2"));
  assert.ok(coverage.some(source => source.source === "daily_ledger" && source.recordCount === "1"));
  assert.ok(coverage.some(source => source.source === "customers"));
  assert.ok(!JSON.stringify(createdBody.run.integritySnapshot).includes("CI-OUTSIDE"));

  const ownerRuns = await request("runs", owner.token);
  const ownerBody = await ownerRuns.json() as { runs: Array<{ id: string }> };
  assert.equal(ownerBody.runs.length, 1);
  assert.equal(ownerBody.runs[0].id, createdBody.run.id);

  const outsiderRuns = await request("runs", outsider.token);
  const outsiderBody = await outsiderRuns.json() as { runs: unknown[] };
  assert.equal(outsiderBody.runs.length, 0);

  const pdfResponse = await fetch(`${baseUrl}/api/audit-reconciliation/runs/${createdBody.run.id}/export/pdf`, {
    headers: { Authorization: `Bearer ${owner.token}` }, signal: AbortSignal.timeout(10_000),
  });
  assert.equal(pdfResponse.status, 200);
  assert.match(pdfResponse.headers.get("content-type") ?? "", /application\/pdf/);
  assert.equal(pdfResponse.headers.get("x-report-snapshot-hash"), createdBody.run.integritySnapshot.contentHash);
  const pdfBytes = Buffer.from(await pdfResponse.arrayBuffer());
  assert.ok(pdfBytes.toString("latin1").startsWith("%PDF-1."));
  assert.ok(pdfBytes.toString("latin1").includes("Source coverage and freshness"));
  assert.ok(pdfBytes.toString("latin1").includes("not proof of synchronization"));

  const xlsxResponse = await fetch(`${baseUrl}/api/audit-reconciliation/runs/${createdBody.run.id}/export/xlsx`, {
    headers: { Authorization: `Bearer ${owner.token}` }, signal: AbortSignal.timeout(10_000),
  });
  assert.equal(xlsxResponse.status, 200);
  const xlsxBytes = Buffer.from(await xlsxResponse.arrayBuffer());
  assert.equal(xlsxBytes.readUInt32LE(0), 0x04034b50);

  const outsiderExport = await fetch(`${baseUrl}/api/audit-reconciliation/runs/${createdBody.run.id}/export/pdf`, {
    headers: { Authorization: `Bearer ${outsider.token}` }, signal: AbortSignal.timeout(10_000),
  });
  assert.equal(outsiderExport.status, 404);

  const exportEvents = await db.select().from(reportExportEvents).where(eq(reportExportEvents.businessId, owner.business.id));
  assert.equal(exportEvents.length, 2);
  assert.ok(exportEvents.every(event => (event.filters as Record<string, unknown>).auditRunId === createdBody.run.id));

  await assert.rejects(
    pool.query("UPDATE financial_reconciliation_runs SET method_version = 'tampered' WHERE id = $1", [createdBody.run.id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_reconciliation_runs WHERE id = $1", [createdBody.run.id]),
    /append-only|UPDATE and DELETE are prohibited/i,
  );
});
