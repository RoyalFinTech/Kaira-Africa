import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { db, pool, dailyLedgerEntries, inventoryProducts, inventoryMovements, savingsGoals, savingsEntries, investmentPlans, investmentDailyRecords, reportExportEvents, reportAccessEvents, reportSnapshots, transactions, users } from "@workspace/db";
import reportsRouter from "../src/routes/reports";
import reportExportsRouter from "../src/routes/report-exports";
import reportAccessRouter from "../src/routes/report-access";
import reportHistoryRouter from "../src/routes/report-history";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
let server: Server | null = null;
let baseUrl = "";

function phoneNumber() { return `87${randomInt(1_000_000, 9_999_999)}`; }
async function createOwner() {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "owner",
  }).returning({ id: users.id });
  const business = await createBusinessForUser(user.id, {
    name: `CI report snapshots ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-report-snapshot-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}
async function createMember(businessId: string) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "staff", businessId,
  }).returning({ id: users.id });
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-report-snapshot-member-ci", ipAddress: "127.0.0.1",
  });
  return { user, token };
}
async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/api", reportsRouter);
  app.use("/api", reportExportsRouter);
  app.use("/api", reportAccessRouter);
  app.use("/api", reportHistoryRouter);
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
async function request(path: string, token: string, method: "GET" | "POST" | "DELETE" = "GET", body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Accept: "application/json", Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}
after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) =>
      server!.close(error => error ? reject(error) : resolve()));
    // This integration test intentionally retains its owner/business fixture: report snapshots
    // and export events are append-only audit records and must not be deleted during cleanup.
  } finally { await pool.end(); }
});

test("report snapshots are repeatable-read, immutable and business-scoped", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const member = await createMember(owner.business.id);
  const createdAt = new Date();
  await db.insert(transactions).values([
    {
      businessId: owner.business.id, reference: `CI-REPORT-GMD-${owner.business.id}`,
      amountMinor: 12500, currency: "GMD", type: "payment", status: "completed",
      paymentMethod: "cash", createdAt,
    },
    {
      businessId: owner.business.id, reference: `CI-REPORT-NGN-${owner.business.id}`,
      amountMinor: 25000, currency: "NGN", type: "payment", status: "completed",
      paymentMethod: "cash", createdAt,
    },
    {
      businessId: outsider.business.id, reference: `CI-REPORT-OUT-${outsider.business.id}`,
      amountMinor: 999999, currency: "USD", type: "payment", status: "completed",
      paymentMethod: "cash", createdAt,
    },
  ]);
  const ledgerDate = new Date().toISOString().slice(0, 10);
  await db.insert(dailyLedgerEntries).values([
    {
      businessId: owner.business.id, entryType: "sale", description: "CI ledger sale",
      amountMinor: 7500, currency: "GMD", status: "recorded", recordedDate: ledgerDate,
    },
    {
      businessId: owner.business.id, entryType: "debt", description: "CI outstanding receivable",
      amountMinor: 4000, balanceMinor: 3500, currency: "GMD", status: "unpaid", recordedDate: ledgerDate,
    },
    {
      businessId: owner.business.id, entryType: "debt_payment", description: "CI debt payment received",
      amountMinor: 2000, currency: "NGN", status: "recorded", recordedDate: ledgerDate,
    },
    {
      businessId: owner.business.id, entryType: "sale", description: "Pending sale is not actual cash",
      amountMinor: 9000, currency: "GMD", status: "pending", recordedDate: ledgerDate,
    },
    {
      businessId: outsider.business.id, entryType: "sale", description: "Outsider ledger sale",
      amountMinor: 999999, currency: "USD", status: "recorded", recordedDate: ledgerDate,
    },
  ]);
  await db.insert(inventoryProducts).values([
    { businessId: owner.business.id, name: "CI low stock GMD", sku: `CI-INV-GMD-${owner.business.id}`, currency: "GMD", quantity: 3, reorderLevel: 5, unitCostMinor: 100, salePriceMinor: 200, active: true },
    { businessId: owner.business.id, name: "CI healthy stock NGN", sku: `CI-INV-NGN-${owner.business.id}`, currency: "NGN", quantity: 10, reorderLevel: 2, unitCostMinor: 300, salePriceMinor: 500, active: true },
    { businessId: outsider.business.id, name: "Outsider stock", sku: `CI-INV-OUT-${outsider.business.id}`, currency: "USD", quantity: 999, reorderLevel: 1, unitCostMinor: 1000, salePriceMinor: 2000, active: true },
  ]);
  const ownerProducts = await db.select({ id: inventoryProducts.id, currency: inventoryProducts.currency }).from(inventoryProducts).where(eq(inventoryProducts.businessId, owner.business.id));
  const gmdProduct = ownerProducts.find(row => row.currency === "GMD")!;
  const ngnProduct = ownerProducts.find(row => row.currency === "NGN")!;
  await db.insert(inventoryMovements).values([
    { businessId: owner.business.id, productId: gmdProduct.id, quantityDelta: 5, type: "purchase" },
    { businessId: owner.business.id, productId: gmdProduct.id, quantityDelta: -2, type: "sale" },
    { businessId: owner.business.id, productId: ngnProduct.id, quantityDelta: -1, type: "sale" },
    { businessId: outsider.business.id, productId: (await db.select({ id: inventoryProducts.id }).from(inventoryProducts).where(eq(inventoryProducts.businessId, outsider.business.id)))[0]!.id, quantityDelta: 999, type: "purchase" },
  ]);
  await startServer();
  const ledgerResponse = await request("/api/reports/generate", owner.token, "POST", { type: "daily_ledger", period: "month" });
  assert.equal(ledgerResponse.status, 201);
  const ledgerReport = await ledgerResponse.json() as { id: string };
  const ledgerSnapshotResponse = await request(`/api/reports/${ledgerReport.id}/snapshot`, owner.token);
  assert.equal(ledgerSnapshotResponse.status, 200);
  const ledgerSnapshot = await ledgerSnapshotResponse.json() as {
    reportType: string;
    contentHash: string;
    sourceWatermarks: Record<string, unknown>;
    payload: { metrics: Record<string, number>; tables: Array<{ name: string; rows: unknown[][] }> };
  };
  assert.equal(ledgerSnapshot.reportType, "daily_ledger");
  assert.ok(ledgerSnapshot.sourceWatermarks.daily_ledger_entries);
  assert.equal(ledgerSnapshot.payload.metrics.cashActivityCount, 2);
  assert.equal(ledgerSnapshot.payload.metrics.receivableEntryCount, 1);
  assert.deepEqual(ledgerSnapshot.payload.tables[0].rows, [
    ["GMD", "sale", "recorded", "7500", 1],
    ["NGN", "debt_payment", "recorded", "2000", 1],
  ]);
  assert.deepEqual(ledgerSnapshot.payload.tables[1].rows, [["GMD", "unpaid", "3500", 1]]);
  assert.doesNotMatch(JSON.stringify(ledgerSnapshot.payload), /CI outstanding receivable|CI ledger sale|customerName/i);

  const ledgerFilteredResponse = await request("/api/reports/generate", owner.token, "POST", {
    type: "daily_ledger", period: "month", currency: "NGN",
  });
  assert.equal(ledgerFilteredResponse.status, 201);
  const ledgerFilteredReport = await ledgerFilteredResponse.json() as { id: string };
  const ledgerFilteredSnapshotResponse = await request(`/api/reports/${ledgerFilteredReport.id}/snapshot`, owner.token);
  const ledgerFilteredSnapshot = await ledgerFilteredSnapshotResponse.json() as {
    filters: Record<string, string>;
    payload: { tables: Array<{ rows: unknown[][] }> };
  };
  assert.equal(ledgerFilteredSnapshot.filters.currency, "NGN");
  assert.deepEqual(ledgerFilteredSnapshot.payload.tables[0].rows, [["NGN", "debt_payment", "recorded", "2000", 1]]);
  assert.deepEqual(ledgerFilteredSnapshot.payload.tables[1].rows, []);

  const ledgerPdf = await request(`/api/reports/${ledgerReport.id}/export/pdf`, owner.token, "POST");
  assert.equal(ledgerPdf.status, 200);
  assert.equal(ledgerPdf.headers.get("x-report-currency"), "ALL");
  assert.equal(ledgerPdf.headers.get("x-report-snapshot-hash"), ledgerSnapshot.contentHash);
  assert.equal((await ledgerPdf.arrayBuffer()).byteLength > 100, true);
  const ledgerXlsx = await request(`/api/reports/${ledgerReport.id}/export/xlsx`, owner.token, "POST");
  assert.equal(ledgerXlsx.status, 200);
  assert.deepEqual(Array.from(new Uint8Array(await ledgerXlsx.arrayBuffer()).slice(0, 2)), [0x50, 0x4b]);

  const inventoryResponse = await request("/api/reports/generate", owner.token, "POST", { type: "inventory", period: "month" });
  assert.equal(inventoryResponse.status, 201);
  const inventoryReport = await inventoryResponse.json() as { id: string };
  const inventorySnapshotResponse = await request(`/api/reports/${inventoryReport.id}/snapshot`, owner.token);
  assert.equal(inventorySnapshotResponse.status, 200);
  const inventorySnapshot = await inventorySnapshotResponse.json() as {
    reportType: string; contentHash: string; sourceWatermarks: Record<string, unknown>;
    payload: { metrics: Record<string, number>; tables: Array<{ rows: unknown[][] }> };
  };
  assert.equal(inventorySnapshot.reportType, "inventory");
  assert.ok(inventorySnapshot.sourceWatermarks.inventory_products);
  assert.ok(inventorySnapshot.sourceWatermarks.inventory_movements);
  assert.equal(inventorySnapshot.payload.metrics.activeProductCount, 2);
  assert.equal(inventorySnapshot.payload.metrics.reorderRiskCount, 1);
  assert.deepEqual(inventorySnapshot.payload.tables[0].rows, [
    ["GMD", 1, "3", "300", "600", 1],
    ["NGN", 1, "10", "3000", "5000", 0],
  ]);
  assert.deepEqual(inventorySnapshot.payload.tables[1].rows, [
    ["GMD", "purchase", 1, "5", "0", "5"],
    ["GMD", "sale", 1, "0", "2", "-2"],
    ["NGN", "sale", 1, "0", "1", "-1"],
  ]);
  const inventoryFilteredResponse = await request("/api/reports/generate", owner.token, "POST", {
    type: "inventory", period: "month", currency: "NGN",
  });
  assert.equal(inventoryFilteredResponse.status, 201);
  const inventoryFilteredReport = await inventoryFilteredResponse.json() as { id: string };
  const inventoryFilteredSnapshot = await request(`/api/reports/${inventoryFilteredReport.id}/snapshot`, owner.token);
  const inventoryFiltered = await inventoryFilteredSnapshot.json() as { filters: Record<string, string>; payload: { tables: Array<{ rows: unknown[][] }> } };
  assert.equal(inventoryFiltered.filters.currency, "NGN");
  assert.deepEqual(inventoryFiltered.payload.tables[0].rows, [["NGN", 1, "10", "3000", "5000", 0]]);
  assert.deepEqual(inventoryFiltered.payload.tables[1].rows, [["NGN", "sale", 1, "0", "1", "-1"]]);
  const inventoryPdf = await request(`/api/reports/${inventoryReport.id}/export/pdf`, owner.token, "POST");
  assert.equal(inventoryPdf.status, 200);
  assert.equal(inventoryPdf.headers.get("x-report-snapshot-hash"), inventorySnapshot.contentHash);
  const inventoryXlsx = await request(`/api/reports/${inventoryReport.id}/export/xlsx`, owner.token, "POST");
  assert.equal(inventoryXlsx.status, 200);
  assert.deepEqual(Array.from(new Uint8Array(await inventoryXlsx.arrayBuffer()).slice(0, 2)), [0x50, 0x4b]);

  const savedDate = new Date().toISOString().slice(0, 10);
  const [goal] = await db.insert(savingsGoals).values({
    businessId: owner.business.id, name: "CI emergency savings", currency: "GMD",
    targetMinor: 50000, savingFrequency: "weekly", status: "active",
  }).returning({ id: savingsGoals.id });
  await db.insert(savingsEntries).values([
    { businessId: owner.business.id, goalId: goal.id, entryType: "deposit", amountMinor: 10000, currency: "GMD", savedDate, destinationType: "mobile_money", provider: "CI fixture" },
    { businessId: owner.business.id, goalId: goal.id, entryType: "withdrawal", amountMinor: 2500, currency: "GMD", savedDate, destinationType: "mobile_money", provider: "CI fixture" },
    { businessId: owner.business.id, entryType: "deposit", amountMinor: 700, currency: "NGN", savedDate, destinationType: "mobile_money", provider: "CI fixture" },
    { businessId: outsider.business.id, entryType: "deposit", amountMinor: 999999, currency: "USD", savedDate, destinationType: "mobile_money", provider: "CI outsider" },
  ]);
  const [plan] = await db.insert(investmentPlans).values({
    businessId: owner.business.id, name: "CI market stall", businessCategory: "retail",
    currency: "GMD", initialInvestmentMinor: 20000, additionalCostsMinor: 5000,
    expectedRevenueMinor: 50000, expectedProfitMinor: 15000, status: "active",
  }).returning({ id: investmentPlans.id });
  const [outsiderPlan] = await db.insert(investmentPlans).values({
    businessId: outsider.business.id, name: "Outsider plan", businessCategory: "retail",
    currency: "USD", initialInvestmentMinor: 90000, additionalCostsMinor: 0,
    expectedRevenueMinor: 200000, expectedProfitMinor: 110000, status: "active",
  }).returning({ id: investmentPlans.id });
  const [ngnPlan] = await db.insert(investmentPlans).values({
    businessId: owner.business.id, name: "CI second-currency plan", businessCategory: "retail",
    currency: "NGN", initialInvestmentMinor: 10000, additionalCostsMinor: 1000,
    expectedRevenueMinor: 30000, expectedProfitMinor: 19000, status: "active",
  }).returning({ id: investmentPlans.id });
  await db.insert(investmentDailyRecords).values([
    { businessId: owner.business.id, planId: plan.id, recordDate: savedDate, salesMinor: 8000, expensesMinor: 3000 },
    { businessId: owner.business.id, planId: ngnPlan.id, recordDate: savedDate, salesMinor: 500, expensesMinor: 100 },
    { businessId: outsider.business.id, planId: outsiderPlan.id, recordDate: savedDate, salesMinor: 999999, expensesMinor: 0 },
  ]);

  const savingsResponse = await request("/api/reports/generate", owner.token, "POST", { type: "savings", period: "month" });
  assert.equal(savingsResponse.status, 201);
  const savingsReport = await savingsResponse.json() as { id: string };
  const savingsSnapshotResponse = await request(`/api/reports/${savingsReport.id}/snapshot`, owner.token);
  assert.equal(savingsSnapshotResponse.status, 200);
  const savingsSnapshot = await savingsSnapshotResponse.json() as {
    reportType: string; contentHash: string; sourceWatermarks: Record<string, unknown>;
    payload: { metrics: Record<string, number>; tables: Array<{ rows: unknown[][] }> };
  };
  assert.equal(savingsSnapshot.reportType, "savings");
  assert.ok(savingsSnapshot.sourceWatermarks.savings_entries);
  assert.ok(savingsSnapshot.sourceWatermarks.savings_goals);
  assert.equal(savingsSnapshot.payload.metrics.periodEntryCount, 3);
  assert.equal(savingsSnapshot.payload.metrics.currentGoalCount, 1);
  assert.deepEqual(savingsSnapshot.payload.tables[0].rows, [["GMD", "deposit", "10000", 1], ["GMD", "withdrawal", "2500", 1], ["NGN", "deposit", "700", 1]]);
  assert.deepEqual(savingsSnapshot.payload.tables[1].rows, [["GMD", 1, "50000", "10000", "2500", "7500"], ["NGN", 0, "0", "700", "0", "700"]]);
  const savingsPdf = await request(`/api/reports/${savingsReport.id}/export/pdf`, owner.token, "POST");
  assert.equal(savingsPdf.status, 200);
  assert.equal(savingsPdf.headers.get("x-report-snapshot-hash"), savingsSnapshot.contentHash);
  const savingsXlsx = await request(`/api/reports/${savingsReport.id}/export/xlsx`, owner.token, "POST");
  assert.equal(savingsXlsx.status, 200);
  assert.deepEqual(Array.from(new Uint8Array(await savingsXlsx.arrayBuffer()).slice(0, 2)), [0x50, 0x4b]);

  const investmentResponse = await request("/api/reports/generate", owner.token, "POST", { type: "investment", period: "month" });
  assert.equal(investmentResponse.status, 201);
  const investmentReport = await investmentResponse.json() as { id: string };
  const investmentSnapshotResponse = await request(`/api/reports/${investmentReport.id}/snapshot`, owner.token);
  assert.equal(investmentSnapshotResponse.status, 200);
  const investmentSnapshot = await investmentSnapshotResponse.json() as {
    reportType: string; contentHash: string; sourceWatermarks: Record<string, unknown>;
    payload: { metrics: Record<string, number>; tables: Array<{ rows: unknown[][] }> };
  };
  assert.equal(investmentSnapshot.reportType, "investment");
  assert.ok(investmentSnapshot.sourceWatermarks.investment_plans);
  assert.ok(investmentSnapshot.sourceWatermarks.investment_daily_records);
  assert.equal(investmentSnapshot.payload.metrics.actualRecordCount, 2);
  assert.equal(investmentSnapshot.payload.metrics.currentPlanCount, 2);
  assert.deepEqual(investmentSnapshot.payload.tables[0].rows, [["GMD", 1, "8000", "3000", "5000"], ["NGN", 1, "500", "100", "400"]]);
  assert.deepEqual(investmentSnapshot.payload.tables[1].rows, [["GMD", 1, "20000", "5000", "50000", "15000"], ["NGN", 1, "10000", "1000", "30000", "19000"]]);
  const investmentFiltered = await request("/api/reports/generate", owner.token, "POST", { type: "investment", period: "month", currency: "GMD" });
  assert.equal(investmentFiltered.status, 201);
  const investmentFilteredReport = await investmentFiltered.json() as { id: string };
  const investmentFilteredSnapshotResponse = await request(`/api/reports/${investmentFilteredReport.id}/snapshot`, owner.token);
  const investmentFilteredSnapshot = await investmentFilteredSnapshotResponse.json() as { filters: Record<string, string>; payload: { tables: Array<{ rows: unknown[][] }> } };
  assert.equal(investmentFilteredSnapshot.filters.currency, "GMD");
  assert.deepEqual(investmentFilteredSnapshot.payload.tables[0].rows, [["GMD", 1, "8000", "3000", "5000"]]);
  assert.deepEqual(investmentFilteredSnapshot.payload.tables[1].rows, [["GMD", 1, "20000", "5000", "50000", "15000"]]);
  const investmentPdf = await request(`/api/reports/${investmentReport.id}/export/pdf`, owner.token, "POST");
  assert.equal(investmentPdf.status, 200);
  assert.equal(investmentPdf.headers.get("x-report-snapshot-hash"), investmentSnapshot.contentHash);
  const investmentXlsx = await request(`/api/reports/${investmentReport.id}/export/xlsx`, owner.token, "POST");
  assert.equal(investmentXlsx.status, 200);
  assert.deepEqual(Array.from(new Uint8Array(await investmentXlsx.arrayBuffer()).slice(0, 2)), [0x50, 0x4b]);

  const generatedResponse = await request("/api/reports/generate", owner.token, "POST", { type: "revenue", period: "month" });
  assert.equal(generatedResponse.status, 201);
  const report = await generatedResponse.json() as { id: string };
  const memberListBeforeShare = await request("/api/reports", member.token);
  assert.equal(memberListBeforeShare.status, 200);
  assert.equal(((await memberListBeforeShare.json()) as Array<{ id: string; canView: boolean; canDownload: boolean }>).some(item => item.id === report.id), false);
  const memberSnapshotBeforeShare = await request(`/api/reports/${report.id}/snapshot`, member.token);
  assert.equal(memberSnapshotBeforeShare.status, 403);
  await memberSnapshotBeforeShare.body?.cancel();

  const grantResponse = await request(`/api/reports/${report.id}/access`, owner.token, "POST", {
    recipientUserId: member.user.id, canView: true, canDownload: false,
  });
  assert.equal(grantResponse.status, 201);
  const memberListAfterShare = await request("/api/reports", member.token);
  const viewOnlyItem = ((await memberListAfterShare.json()) as Array<{ id: string; canView: boolean; canDownload: boolean }>).find(item => item.id === report.id);
  assert.ok(viewOnlyItem);
  assert.equal(viewOnlyItem.canView, true);
  assert.equal(viewOnlyItem.canDownload, false);
  const memberSnapshotAfterShare = await request(`/api/reports/${report.id}/snapshot`, member.token);
  assert.equal(memberSnapshotAfterShare.status, 200);
  await memberSnapshotAfterShare.body?.cancel();
  const previousMemberApiKey = process.env.OPENAI_API_KEY;
  const previousMemberModel = process.env.OPENAI_MODEL;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  try {
    const memberExplanation = await request(`/api/reports/${report.id}/explanation`, member.token, "POST");
    assert.equal(memberExplanation.status, 200);
    await memberExplanation.body?.cancel();
  } finally {
    if (previousMemberApiKey !== undefined) process.env.OPENAI_API_KEY = previousMemberApiKey;
    if (previousMemberModel !== undefined) process.env.OPENAI_MODEL = previousMemberModel;
  }
  const memberViewOnlyExport = await request(`/api/reports/${report.id}/export/pdf`, member.token, "POST");
  assert.equal(memberViewOnlyExport.status, 403);
  await memberViewOnlyExport.body?.cancel();
  const downloadOnlyGrant = await request(`/api/reports/${report.id}/access`, owner.token, "POST", {
    recipientUserId: member.user.id, canView: false, canDownload: true,
  });
  assert.equal(downloadOnlyGrant.status, 200);
  const memberDownloadList = await request("/api/reports", member.token);
  const downloadOnlyItem = ((await memberDownloadList.json()) as Array<{ id: string; description: string; canView: boolean; canDownload: boolean }>).find(item => item.id === report.id);
  assert.ok(downloadOnlyItem);
  assert.equal(downloadOnlyItem.description, "");
  assert.equal(downloadOnlyItem.canView, false);
  assert.equal(downloadOnlyItem.canDownload, true);
  const memberSnapshotDownloadOnly = await request(`/api/reports/${report.id}/snapshot`, member.token);
  assert.equal(memberSnapshotDownloadOnly.status, 403);
  await memberSnapshotDownloadOnly.body?.cancel();
  const memberDownloadOnly = await request(`/api/reports/${report.id}/export/pdf`, member.token, "POST");
  assert.equal(memberDownloadOnly.status, 200);
  await memberDownloadOnly.arrayBuffer();

  const revokeResponse = await request(`/api/reports/${report.id}/access/${member.user.id}`, owner.token, "DELETE");
  assert.equal(revokeResponse.status, 200);
  const memberAfterRevoke = await request(`/api/reports/${report.id}/export/pdf`, member.token, "POST");
  assert.equal(memberAfterRevoke.status, 403);
  await memberAfterRevoke.body?.cancel();
  const accessEvents = await db.select().from(reportAccessEvents).where(eq(reportAccessEvents.reportId, report.id));
  assert.deepEqual(accessEvents.map(event => event.action).sort(), ["granted", "revoked", "updated"]);

  const memberCreatedReportResponse = await request("/api/reports/generate", member.token, "POST", { type: "revenue", period: "month" });
  assert.equal(memberCreatedReportResponse.status, 201);
  const memberCreatedReport = await memberCreatedReportResponse.json() as { id: string };
  const memberCreatedList = await request("/api/reports", member.token);
  const memberCreatedItem = ((await memberCreatedList.json()) as Array<{ id: string; canView: boolean; canDownload: boolean }>).find(item => item.id === memberCreatedReport.id);
  assert.ok(memberCreatedItem);
  assert.equal(memberCreatedItem.canView, true);
  assert.equal(memberCreatedItem.canDownload, true);
  const memberCreatorExport = await request(`/api/reports/${memberCreatedReport.id}/export/pdf`, member.token, "POST");
  assert.equal(memberCreatorExport.status, 200);
  await memberCreatorExport.arrayBuffer();

  const outsiderGrant = await request(`/api/reports/${report.id}/access`, owner.token, "POST", {
    recipientUserId: outsider.user.id, canView: true, canDownload: false,
  });
  assert.equal(outsiderGrant.status, 404);
  await outsiderGrant.body?.cancel();

  const snapshotResponse = await request(`/api/reports/${report.id}/snapshot`, owner.token);
  assert.equal(snapshotResponse.status, 200);
  const snapshot = await snapshotResponse.json() as {
    reportId: string; contentHash: string;
    payload: { tables: Array<{ rows: unknown[][] }> };
    sourceWatermarks: Record<string, unknown>;
  };
  assert.equal(snapshot.reportId, report.id);
  assert.match(snapshot.contentHash, /^[a-f0-9]{64}$/);
  const currencyRows = snapshot.payload.tables[0].rows;
  assert.deepEqual(currencyRows, [["GMD", "12500", 1], ["NGN", "25000", 1]]);

  const filteredResponse = await request("/api/reports/generate", owner.token, "POST", {
    type: "revenue", period: "month", currency: "NGN",
  });
  assert.equal(filteredResponse.status, 201);
  const filteredReport = await filteredResponse.json() as { id: string };
  const filteredSnapshotResponse = await request(`/api/reports/${filteredReport.id}/snapshot`, owner.token);
  assert.equal(filteredSnapshotResponse.status, 200);
  const filteredSnapshot = await filteredSnapshotResponse.json() as {
    filters: Record<string, string>;
    payload: { tables: Array<{ rows: unknown[][] }> };
  };
  assert.equal(filteredSnapshot.filters.currency, "NGN");
  assert.deepEqual(filteredSnapshot.payload.tables[0].rows, [["NGN", "25000", 1]]);

  const invalidCurrencyScope = await request("/api/reports/generate", owner.token, "POST", {
    type: "customer", period: "month", currency: "NGN",
  });
  assert.equal(invalidCurrencyScope.status, 400);
  await invalidCurrencyScope.body?.cancel();
  assert.ok(snapshot.sourceWatermarks.transactions);
  assert.doesNotMatch(JSON.stringify(snapshot.payload), /email|phone|firstName|lastName/i);


  const previousApiKey = process.env.OPENAI_API_KEY;
  const previousModel = process.env.OPENAI_MODEL;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  try {
    const explanationResponse = await request(`/api/reports/${report.id}/explanation`, owner.token, "POST");
    assert.equal(explanationResponse.status, 200);
    const explanation = await explanationResponse.json() as {
      provider: string;
      snapshotHash: string;
      explanation: { observations: string[]; interpretations: string[]; recommendedActions: string[]; limitations: string[] };
    };
    assert.equal(explanation.provider, "deterministic");
    assert.equal(explanation.snapshotHash, snapshot.contentHash);
    assert.ok(explanation.explanation.observations.length > 0);
    assert.ok(explanation.explanation.limitations.length > 0);
    assert.equal(explanationResponse.headers.get("cache-control"), "private, no-store");
  } finally {
    if (previousApiKey !== undefined) process.env.OPENAI_API_KEY = previousApiKey;
    if (previousModel !== undefined) process.env.OPENAI_MODEL = previousModel;
  }
  const deniedExplanation = await request(`/api/reports/${report.id}/explanation`, outsider.token, "POST");
  assert.equal(deniedExplanation.status, 404);
  await deniedExplanation.body?.cancel();

  const memberExport = await request(`/api/reports/${report.id}/export/pdf`, member.token, "POST");
  assert.equal(memberExport.status, 403);
  await memberExport.body?.cancel();

  const pdfExport = await request(`/api/reports/${report.id}/export/pdf`, owner.token, "POST");
  assert.equal(pdfExport.status, 200);
  assert.equal(pdfExport.headers.get("content-type"), "application/pdf");
  assert.equal(pdfExport.headers.get("x-report-snapshot-hash"), snapshot.contentHash);
  assert.equal(pdfExport.headers.get("x-report-currency"), "ALL");
  assert.equal(pdfExport.headers.get("x-report-range-start"), snapshot.filters.startInclusive.slice(0, 10));
  assert.equal(pdfExport.headers.get("x-report-range-end"), new Date(Date.parse(snapshot.filters.endExclusive) - 1).toISOString().slice(0, 10));
  assert.equal((await pdfExport.arrayBuffer()).byteLength > 100, true);

  const filteredExport = await request(`/api/reports/${filteredReport.id}/export/xlsx`, owner.token, "POST");
  assert.equal(filteredExport.status, 200);
  assert.equal(filteredExport.headers.get("x-report-currency"), "NGN");
  assert.equal(filteredExport.headers.get("x-report-snapshot-hash")?.length, 64);
  await filteredExport.arrayBuffer();

  const xlsxExport = await request(`/api/reports/${report.id}/export/xlsx`, owner.token, "POST");
  assert.equal(xlsxExport.status, 200);
  assert.match(xlsxExport.headers.get("content-type") ?? "", /spreadsheetml/);
  const xlsxBytes = new Uint8Array(await xlsxExport.arrayBuffer());
  assert.deepEqual(Array.from(xlsxBytes.slice(0, 2)), [0x50, 0x4b]);

  const deniedExport = await request(`/api/reports/${report.id}/export/pdf`, outsider.token, "POST");
  assert.equal(deniedExport.status, 404);
  await deniedExport.body?.cancel();

  const exportEvents = await db.select().from(reportExportEvents).where(eq(reportExportEvents.reportId, report.id));
  assert.deepEqual(exportEvents.map(event => event.format).sort(), ["pdf", "pdf", "xlsx"]);

  const outsiderResponse = await request(`/api/reports/${report.id}/snapshot`, outsider.token);
  assert.equal(outsiderResponse.status, 404);
  await outsiderResponse.body?.cancel();

  await assert.rejects(
    db.update(reportSnapshots).set({ payload: { tampered: true } }).where(eq(reportSnapshots.reportId, report.id)),
  );
  await assert.rejects(
    db.delete(reportSnapshots).where(eq(reportSnapshots.reportId, report.id)),
  );

  await db.insert(transactions).values({
    businessId: owner.business.id, reference: `CI-REPORT-LATE-${owner.business.id}`,
    amountMinor: 50000, currency: "GMD", type: "payment", status: "completed",
    paymentMethod: "cash", createdAt: new Date(Date.now() + 1000),
  });
  const reread = await request(`/api/reports/${report.id}/snapshot`, owner.token);
  assert.equal(reread.status, 200);
  const unchanged = await reread.json() as { contentHash: string; payload: { tables: Array<{ rows: unknown[][] }> } };
  assert.equal(unchanged.contentHash, snapshot.contentHash);
  assert.deepEqual(unchanged.payload.tables[0].rows, currencyRows);

  const unsupportedTeam = await request("/api/reports/generate", owner.token, "POST", { type: "team", period: "month" });
  assert.equal(unsupportedTeam.status, 422);

  const savedTypes = ["revenue", "transaction", "customer", "activity", "daily_ledger", "inventory", "savings", "investment"];
  const savedDefinitions = await Promise.all(savedTypes.map(type => request("/api/reports/definitions", owner.token, "POST", {
    name: "CI " + type + " saved definition", type,
    filters: { period: "month", timezone: "UTC", currency: "ALL" },
  })));
  assert.deepEqual(savedDefinitions.map(response => response.status), savedTypes.map(() => 201));
  const definitionsList = await request("/api/reports/definitions", member.token);
  assert.equal(definitionsList.status, 200);
  const listedDefinitions = await definitionsList.json() as Array<{ type: string }>;
  for (const type of savedTypes) assert.equal(listedDefinitions.some(definition => definition.type === type), true);
  const memberCreateDefinition = await request("/api/reports/definitions", member.token, "POST", {
    name: "Staff must not create", type: "revenue", filters: { period: "month", timezone: "UTC" },
  });
  assert.equal(memberCreateDefinition.status, 403);
  await memberCreateDefinition.body?.cancel();
});
