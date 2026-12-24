import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  db, pool, users, businesses, transactions, dailyLedgerEntries,
} from "@workspace/db";
import reviewCasesRouter from "../src/routes/financial-review-cases";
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
    name: `CI review case ${randomInt(100_000, 999_999)}`,
    type: "small_business", industry: "retail", country: "The Gambia", city: "Banjul",
  });
  businessIds.push(business.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-phase4-case-ci", ipAddress: "127.0.0.1",
  });
  return { user, business, token };
}

async function createReviewer(businessId: string) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: phoneNumber(), role: "admin", businessId,
  }).returning({ id: users.id });
  userIds.push(user.id);
  const token = generateSessionToken("usr");
  await createUserSession({
    userId: user.id, tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-phase4-case-reviewer-ci", ipAddress: "127.0.0.1",
  });
  return { user, token };
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/api", reviewCasesRouter);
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

test("financial exception cases support tenant-safe assignment, evidence, approval and immutable history", {
  skip: !enabled,
}, async () => {
  const owner = await createOwner();
  const outsider = await createOwner();
  const reviewer = await createReviewer(owner.business.id);
  const [tx] = await db.insert(transactions).values({
    businessId: owner.business.id, reference: `CI-CASE-${owner.business.id}`,
    amountMinor: 12500, currency: "GMD", type: "payment",
    status: "completed", paymentMethod: "cash",
  }).returning({ id: transactions.id });
  const [ledger] = await db.insert(dailyLedgerEntries).values({
    businessId: owner.business.id, entryType: "sale", description: "Till receipt",
    amountMinor: 12500, currency: "GMD", status: "recorded",
  }).returning({ id: dailyLedgerEntries.id });
  const [outsiderTx] = await db.insert(transactions).values({
    businessId: outsider.business.id, reference: `CI-OTHER-${outsider.business.id}`,
    amountMinor: 900, currency: "GMD", type: "payment", status: "completed",
    paymentMethod: "cash",
  }).returning({ id: transactions.id });

  await startServer();

  const created = await request("cases", owner.token, "POST", {
    caseType: "reconciliation_difference",
    severity: "high",
    title: "Review transaction and ledger variance",
    description: "Investigate the source evidence before any correction is considered.",
    sourceIds: [tx.id, ledger.id],
    evidence: [{ kind: "receipt_reference", reference: "evidence://ci-receipt-01" }],
  });
  assert.equal(created.status, 201);
  const createdBody = await created.json() as { reviewCase: { id: string; status: string; sourceRefs: unknown[] } };
  const caseId = createdBody.reviewCase.id;
  assert.equal(createdBody.reviewCase.status, "open");
  assert.equal(createdBody.reviewCase.sourceRefs.length, 2);

  const crossTenant = await request("cases", owner.token, "POST", {
    caseType: "transaction_integrity", severity: "high",
    title: "Cross-tenant attempt", description: "Must not open a case on another business record.",
    sourceIds: [outsiderTx.id],
  });
  assert.equal(crossTenant.status, 404);
  await crossTenant.body?.cancel();

  const outsiderList = await request("cases", outsider.token);
  const outsiderBody = await outsiderList.json() as { cases: unknown[] };
  assert.equal(outsiderBody.cases.length, 0);

  const wrongAssignee = await request(`cases/${caseId}`, owner.token, "PATCH", {
    assignedTo: outsider.user.id,
  });
  assert.equal(wrongAssignee.status, 404);
  await wrongAssignee.body?.cancel();

  const assigned = await request(`cases/${caseId}`, owner.token, "PATCH", {
    assignedTo: owner.user.id,
  });
  assert.equal(assigned.status, 200);

  const inReview = await request(`cases/${caseId}`, owner.token, "PATCH", { status: "in_review" });
  assert.equal(inReview.status, 200);
  const pendingApproval = await request(`cases/${caseId}`, owner.token, "PATCH", { status: "pending_approval" });
  assert.equal(pendingApproval.status, 200);

  const comment = await request(`cases/${caseId}/comments`, owner.token, "POST", {
    comment: "Receipt reference checked; keep the case open for approval.",
    evidence: [{ kind: "receipt_reference", reference: "evidence://ci-receipt-02" }],
  });
  assert.equal(comment.status, 201);
  const commentBody = await comment.json() as { comment: { id: string; evidence: unknown[] } };
  assert.equal(commentBody.comment.evidence.length, 1);

  const comments = await request(`cases/${caseId}/comments`, owner.token);
  const commentsBody = await comments.json() as { comments: Array<{ id: string }> };
  assert.equal(commentsBody.comments.length, 1);

  const selfApproval = await request(`cases/${caseId}/resolve`, owner.token, "POST", {
    decision: "resolved", reason: "Creator cannot approve their own exception case.",
  });
  assert.equal(selfApproval.status, 409);
  await selfApproval.body?.cancel();

  const resolved = await request(`cases/${caseId}/resolve`, reviewer.token, "POST", {
    decision: "resolved", reason: "Independent reviewer verified the evidence; no source correction was required.",
  });
  assert.equal(resolved.status, 200);
  const resolvedBody = await resolved.json() as { reviewCase: { status: string; resolutionReason: string }; financialRecordsModified: boolean };
  assert.equal(resolvedBody.reviewCase.status, "resolved");
  assert.equal(resolvedBody.financialRecordsModified, false);

  const list = await request("cases?status=resolved", owner.token);
  const listBody = await list.json() as { cases: Array<{ id: string; status: string }> };
  assert.equal(listBody.cases.length, 1);
  assert.equal(listBody.cases[0].id, caseId);

  const audit = await pool.query(
    "SELECT event_type FROM financial_audit_events WHERE business_id = $1 ORDER BY created_at",
    [owner.business.id],
  );
  const eventTypes = audit.rows.map(row => row.event_type);
  assert.ok(eventTypes.includes("review_case_opened"));
  assert.ok(eventTypes.includes("review_case_assigned"));
  assert.ok(eventTypes.includes("review_case_status_changed"));
  assert.ok(eventTypes.includes("review_case_comment_added"));
  assert.ok(eventTypes.includes("review_case_resolved"));

  await assert.rejects(
    pool.query("UPDATE financial_review_case_comments SET comment = 'tampered' WHERE id = $1", [commentBody.comment.id]),
    /append-only|UPDATE and direct DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_review_case_comments WHERE id = $1", [commentBody.comment.id]),
    /append-only|UPDATE and direct DELETE are prohibited/i,
  );
  await assert.rejects(
    pool.query("DELETE FROM financial_review_cases WHERE id = $1", [caseId]),
    /cannot be deleted|resolve or dismiss/i,
  );

  const sourceState = await pool.query(
    "SELECT amount_minor::text AS amount_minor, status FROM transactions WHERE business_id = $1 AND id = $2",
    [owner.business.id, tx.id],
  );
  assert.equal(sourceState.rows[0].amount_minor, "12500");
  assert.equal(sourceState.rows[0].status, "completed");
});
