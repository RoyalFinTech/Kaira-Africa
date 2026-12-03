import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import {
  db,
  pool,
  users,
  businesses,
} from "@workspace/db";
import savingsRouter from "../src/routes/savings";
import investmentsRouter from "../src/routes/investments";
import businessesRouter from "../src/routes/businesses";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser, updateBusiness } from "../src/repositories/businesses";
import { dateInBusinessTimeZone } from "../src/lib/business-date";

// Runs against disposable PostgreSQL only in Backend CI after migrations.
const databaseAcceptanceEnabled =
  process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

function phoneNumber(): string {
  return `87${randomInt(1_000_000, 9_999_999)}`;
}

function addCalendarDays(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

async function createTestUser(role: "owner" | "staff" = "owner", businessId?: string) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220",
    phoneNumber: phoneNumber(),
    role,
    ...(businessId ? { businessId } : {}),
  }).returning({ id: users.id });
  testUserIds.push(user.id);
  return user;
}

async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken("usr");
  await createUserSession({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    userAgent: "kaira-business-date-route-ci",
    ipAddress: "127.0.0.1",
  });
  return token;
}

async function startTestServer(): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use("/api", savingsRouter);
  app.use("/api", investmentsRouter);
  app.use("/api", businessesRouter);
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

async function request(
  method: "GET" | "POST" | "PATCH",
  path: string,
  token?: string,
  body?: unknown,
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
}

after(async () => {
  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => error ? reject(error) : resolve());
      });
      server = null;
    }
    for (const userId of testUserIds) {
      await db.update(users).set({ businessId: null }).where(eq(users.id, userId));
    }
    for (const userId of testUserIds) {
      await db.delete(businesses).where(eq(businesses.ownerId, userId));
    }
    for (const userId of testUserIds) {
      await db.delete(users).where(eq(users.id, userId));
    }
  } finally {
    await pool.end();
  }
});

test("business preferences return the authenticated tenant timezone and restrict updates to owners", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, {
    name: `CI business preferences ${randomInt(100_000, 999_999)}`,
    type: "small_business",
    industry: "retail",
    country: "The Gambia",
    city: "Banjul",
  });
  const staff = await createTestUser("staff", business.id);
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(outsiderOwner.id, {
    name: `CI preferences outsider ${randomInt(100_000, 999_999)}`,
    type: "small_business",
    industry: "retail",
    country: "The Gambia",
    city: "Banjul",
  });
  await updateBusiness(outsiderBusiness.id, { timeZone: "America/Los_Angeles" });

  const ownerToken = await createSession(owner.id);
  const staffToken = await createSession(staff.id);
  const outsiderToken = await createSession(outsiderOwner.id);
  await startTestServer();

  const anonymous = await request("GET", "/api/businesses/me/preferences");
  assert.equal(anonymous.status, 401);
  await anonymous.body?.cancel();

  const ownerRead = await request("GET", "/api/businesses/me/preferences", ownerToken);
  assert.equal(ownerRead.status, 200);
  assert.deepEqual(await ownerRead.json(), { timeZone: "Africa/Banjul" });

  const ownerUpdate = await request("PATCH", "/api/businesses/me/preferences", ownerToken, {
    timeZone: "Pacific/Kiritimati",
  });
  assert.equal(ownerUpdate.status, 200);
  assert.deepEqual(await ownerUpdate.json(), { timeZone: "Pacific/Kiritimati" });

  const staffRead = await request("GET", "/api/businesses/me/preferences", staffToken);
  assert.equal(staffRead.status, 200);
  assert.deepEqual(await staffRead.json(), { timeZone: "Pacific/Kiritimati" });

  const staffUpdate = await request("PATCH", "/api/businesses/me/preferences", staffToken, {
    timeZone: "America/New_York",
  });
  assert.equal(staffUpdate.status, 403);
  await staffUpdate.body?.cancel();

  const outsiderRead = await request("GET", "/api/businesses/me/preferences", outsiderToken);
  assert.equal(outsiderRead.status, 200);
  assert.deepEqual(await outsiderRead.json(), { timeZone: "America/Los_Angeles" });

  const invalidZone = await request("PATCH", "/api/businesses/me/preferences", ownerToken, {
    timeZone: "Not/A_Real_Time_Zone",
  });
  assert.equal(invalidZone.status, 400);
  await invalidZone.body?.cancel();

  const unchanged = await request("GET", "/api/businesses/me/preferences", ownerToken);
  assert.equal(unchanged.status, 200);
  assert.deepEqual(await unchanged.json(), { timeZone: "Pacific/Kiritimati" });
});

test("Savings and Investment routes use the configured business-local date for defaults and future-date guards", {
  skip: !databaseAcceptanceEnabled,
}, async (t) => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, {
    name: `CI business date ${randomInt(100_000, 999_999)}`,
    type: "small_business",
    industry: "retail",
    country: "The Gambia",
    city: "Banjul",
  });
  const updatedBusiness = await updateBusiness(business.id, {
    timeZone: "Pacific/Kiritimati",
  });
  assert.equal(updatedBusiness?.timeZone, "Pacific/Kiritimati");

  const token = await createSession(owner.id);
  await startTestServer();

  // Freeze at the next 23:30 UTC boundary. Kiritimati is already on the
  // following local calendar date, so a UTC-based route regression always fails.
  const fixedNow = new Date();
  fixedNow.setUTCHours(23, 30, 0, 0);
  if (fixedNow.getTime() <= Date.now()) {
    fixedNow.setUTCDate(fixedNow.getUTCDate() + 1);
  }
  const utcDate = fixedNow.toISOString().slice(0, 10);
  const expectedLocalToday = dateInBusinessTimeZone(
    fixedNow,
    "Pacific/Kiritimati",
  );
  assert.notEqual(expectedLocalToday, utcDate);
  t.mock.timers.enable({ apis: ["Date"], now: fixedNow });
  const futureLocalDate = addCalendarDays(expectedLocalToday, 1);

  const savingsDeposit = await request("POST", "/api/savings/entries", token, {
    entryType: "deposit",
    amount: 10,
    currency: "GMD",
    destinationType: "cash",
    provider: "CI local date default",
  });
  assert.equal(savingsDeposit.status, 201);
  const savedEntry = await savingsDeposit.json() as { savedDate: string };
  assert.equal(savedEntry.savedDate, expectedLocalToday);

  const savingsWithdrawal = await request("POST", "/api/savings/entries", token, {
    entryType: "withdrawal",
    amount: 1,
    currency: "GMD",
    destinationType: "cash",
    provider: "CI local date withdrawal",
  });
  assert.equal(savingsWithdrawal.status, 201);
  const savedWithdrawal = await savingsWithdrawal.json() as { savedDate: string };
  assert.equal(savedWithdrawal.savedDate, expectedLocalToday);

  const futureSavingsDeposit = await request("POST", "/api/savings/entries", token, {
    entryType: "deposit",
    amount: 1,
    currency: "GMD",
    savedDate: futureLocalDate,
    destinationType: "cash",
    provider: "CI future date guard",
  });
  assert.equal(futureSavingsDeposit.status, 400);
  await futureSavingsDeposit.body?.cancel();

  const planResponse = await request("POST", "/api/investment-plans", token, {
    name: "CI business-local date plan",
    businessCategory: "Other",
    customCategory: "Local date acceptance",
    businessModel: "offline",
    currency: "GMD",
    initialInvestment: 10,
    additionalCosts: 0,
    expectedRevenue: 20,
    expectedProfit: 10,
  });
  assert.equal(planResponse.status, 201);
  const plan = await planResponse.json() as { id: string };

  const dailyRecord = await request(
    "POST",
    `/api/investment-plans/${plan.id}/daily`,
    token,
    { sales: 2, expenses: 1 },
  );
  assert.equal(dailyRecord.status, 201);
  const savedDailyRecord = await dailyRecord.json() as { recordDate: string };
  assert.equal(savedDailyRecord.recordDate, expectedLocalToday);

  const futureDailyRecord = await request(
    "POST",
    `/api/investment-plans/${plan.id}/daily`,
    token,
    { recordDate: futureLocalDate, sales: 2, expenses: 1 },
  );
  assert.equal(futureDailyRecord.status, 400);
  await futureDailyRecord.body?.cancel();
});
