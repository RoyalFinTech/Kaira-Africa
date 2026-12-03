import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { and, eq, sql } from "drizzle-orm";
import {
  businesses,
  crmInteractions,
  customers,
  db,
  pool,
  users,
} from "@workspace/db";
import crmRouter from "../src/routes/crm";
import customersRouter from "../src/routes/customers";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

// Runs against disposable PostgreSQL only in Backend CI after migrations.
const databaseAcceptanceEnabled =
  process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

function phoneNumber(): string {
  return `87${randomInt(1_000_000, 9_999_999)}`;
}

function businessInput(label: string) {
  return {
    name: `CI CRM route ${label} ${randomInt(100_000, 999_999)}`,
    type: "small_business",
    industry: "retail",
    country: "The Gambia",
    city: "Banjul",
  };
}

async function createTestUser(
  role: "owner" | "staff" = "owner",
  businessId?: string,
) {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220",
    phoneNumber: phoneNumber(),
    role,
    ...(businessId ? { businessId } : {}),
  }).returning({ id: users.id, role: users.role });
  testUserIds.push(user.id);
  return user;
}

async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken("usr");
  await createUserSession({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    userAgent: "kaira-crm-route-ci",
    ipAddress: "127.0.0.1",
  });
  return token;
}

async function startTestServer(): Promise<void> {
  // Each test case owns one ephemeral server. Close the previous case's
  // listener before replacing the shared reference so it cannot keep CI alive.
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => error ? reject(error) : resolve());
    });
    server = null;
  }
  const app = express();
  app.use(express.json());
  app.use("/api", crmRouter);
  app.use("/api", customersRouter);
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
  method: "GET" | "POST" | "PATCH" | "PUT",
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
    signal: AbortSignal.timeout(5_000),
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

test("CRM staff can create interactions only for their business and only follow-ups can be completed", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("staff"));
  const staff = await createTestUser("staff", business.id);
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(
    outsiderOwner.id,
    businessInput("outsider"),
  );

  const [customer] = await db.insert(customers).values({
    businessId: business.id,
    firstName: "CI",
    lastName: "Customer",
    status: "active",
    profileData: {},
  }).returning({ id: customers.id });
  const [outsiderCustomer] = await db.insert(customers).values({
    businessId: outsiderBusiness.id,
    firstName: "Other",
    lastName: "Business",
    status: "active",
    profileData: {},
  }).returning({ id: customers.id });

  const staffToken = await createSession(staff.id);
  await startTestServer();

  const anonymousResponse = await request("POST", "/api/crm/interactions", undefined, {
    customerId: customer.id,
    title: "Unauthorized note",
    note: "Must not be saved",
  });
  assert.equal(anonymousResponse.status, 401);
  await anonymousResponse.body?.cancel();

  const createdResponse = await request("POST", "/api/crm/interactions", staffToken, {
    customerId: customer.id,
    type: "note",
    title: "Staff customer note",
    note: "Recorded by an authenticated staff member",
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json() as {
    id: string;
    businessId: string;
    customerId: string;
    type: string;
    title: string;
  };
  assert.equal(created.businessId, business.id);
  assert.equal(created.customerId, customer.id);
  assert.equal(created.type, "note");
  assert.equal(created.title, "Staff customer note");

  const crossBusinessResponse = await request("POST", "/api/crm/interactions", staffToken, {
    customerId: outsiderCustomer.id,
    type: "note",
    title: "Cross-business attempt",
    note: "Must be rejected",
  });
  assert.equal(crossBusinessResponse.status, 404);
  await crossBusinessResponse.body?.cancel();

  const [note] = await db.insert(crmInteractions).values({
    businessId: business.id,
    customerId: customer.id,
    userId: staff.id,
    type: "note",
    title: "Ordinary note",
    note: "Not a follow-up",
  }).returning({ id: crmInteractions.id });

  const [followUp] = await db.insert(crmInteractions).values({
    businessId: business.id,
    customerId: customer.id,
    userId: staff.id,
    type: "follow_up",
    title: "Call customer",
    note: "Scheduled follow-up",
    nextActionAt: new Date(Date.now() + 60 * 60 * 1000),
  }).returning({ id: crmInteractions.id });

  const noteCompleteResponse = await request(
    "PATCH",
    `/api/crm/interactions/${note.id}/complete`,
    staffToken,
  );
  assert.equal(noteCompleteResponse.status, 404);
  await noteCompleteResponse.body?.cancel();

  const [unchangedNote] = await db.select({ completedAt: crmInteractions.completedAt })
    .from(crmInteractions)
    .where(and(eq(crmInteractions.id, note.id), eq(crmInteractions.businessId, business.id)))
    .limit(1);
  assert.equal(unchangedNote?.completedAt, null);

  const followUpCompleteResponse = await request(
    "PATCH",
    `/api/crm/interactions/${followUp.id}/complete`,
    staffToken,
  );
  assert.equal(followUpCompleteResponse.status, 200);
  const completed = await followUpCompleteResponse.json() as { id: string; completedAt: string | null };
  assert.equal(completed.id, followUp.id);
  assert.ok(completed.completedAt);

  const crossBusinessCompleteResponse = await request(
    "PATCH",
    `/api/crm/interactions/${followUp.id}/complete`,
    await createSession(outsiderOwner.id),
  );
  assert.equal(crossBusinessCompleteResponse.status, 404);
  await crossBusinessCompleteResponse.body?.cancel();
});


test("CRM customer profiles support optional fields, DOB search, updates, and tenant isolation", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("customer-profile"));
  const staff = await createTestUser("staff", business.id);
  const outsiderOwner = await createTestUser();
  const outsiderBusiness = await createBusinessForUser(
    outsiderOwner.id,
    businessInput("customer-profile-outsider"),
  );
  const staffToken = await createSession(staff.id);
  const outsiderToken = await createSession(outsiderOwner.id);
  await startTestServer();

  const createdResponse = await request("POST", "/api/crm/customers", staffToken, {
    firstName: "Amina",
    lastName: "Jallow",
    profileData: { dateOfBirth: "1992-04-17", maritalStatus: "single", preferences: "Call before delivery" },
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json() as {
    id: string; businessId: string; firstName: string; lastName: string;
    email: string | null; phone: string | null; profileData: Record<string, unknown>;
  };
  assert.equal(created.businessId, business.id);
  assert.equal(created.firstName, "Amina");
  assert.equal(created.lastName, "Jallow");
  assert.equal(created.email, null);
  assert.equal(created.phone, null);
  assert.equal(created.profileData.dateOfBirth, "1992-04-17");

  const dobSearchResponse = await request(
    "GET",
    "/api/crm/customers?search=1992-04-17",
    staffToken,
  );
  assert.equal(dobSearchResponse.status, 200);
  const dobSearch = await dobSearchResponse.json() as {
    customers: Array<{ id: string; profileData: Record<string, unknown> }>;
    total: number;
  };
  assert.equal(dobSearch.total, 1);
  assert.equal(dobSearch.customers[0]?.id, created.id);

  const updateResponse = await request("PUT", `/api/crm/customers/${created.id}`, staffToken, {
    profileData: { dateOfBirth: "1992-04-17", maritalStatus: "married", occupation: "Teacher" },
    city: "Brikama",
  });
  assert.equal(updateResponse.status, 200);
  const updated = await updateResponse.json() as {
    city: string | null; profileData: Record<string, unknown>;
  };
  assert.equal(updated.city, "Brikama");
  assert.equal(updated.profileData.maritalStatus, "married");
  assert.equal(updated.profileData.occupation, "Teacher");

  const crossBusinessUpdate = await request(
    "PUT",
    `/api/crm/customers/${created.id}`,
    outsiderToken,
    { city: "Unauthorized change" },
  );
  assert.equal(crossBusinessUpdate.status, 404);
  await crossBusinessUpdate.body?.cancel();

  const invalidCreate = await request("POST", "/api/crm/customers", staffToken, {
    firstName: "",
    lastName: "Missing first name",
  });
  assert.equal(invalidCreate.status, 400);
  await invalidCreate.body?.cancel();

  const [persisted] = await db.select({
    city: customers.city,
    profileData: customers.profileData,
    businessId: customers.businessId,
  }).from(customers).where(eq(customers.id, created.id)).limit(1);
  assert.equal(persisted?.businessId, business.id);
  assert.equal(persisted?.city, "Brikama");
  assert.equal((persisted?.profileData as Record<string, unknown>)?.maritalStatus, "married");
});

test("CRM customer partial profile updates preserve omitted fields and clear explicitly blank fields", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("profile-merge"));
  const [customer] = await db.insert(customers).values({
    businessId: business.id,
    firstName: "CI",
    lastName: "Profile",
    status: "active",
    profileData: {
      dateOfBirth: "1992-04-17",
      maritalStatus: "single",
      occupation: "Teacher",
      preferences: "Call before delivery",
    },
  }).returning({ id: customers.id });
  const token = await createSession(owner.id);
  await startTestServer();

  const partialUpdate = await request("PUT", `/api/crm/customers/${customer.id}`, token, {
    profileData: { maritalStatus: "married" },
  });
  assert.equal(partialUpdate.status, 200);
  const partiallyUpdated = await partialUpdate.json() as {
    profileData: Record<string, unknown>;
  };
  assert.equal(partiallyUpdated.profileData.dateOfBirth, "1992-04-17");
  assert.equal(partiallyUpdated.profileData.maritalStatus, "married");
  assert.equal(partiallyUpdated.profileData.occupation, "Teacher");
  assert.equal(partiallyUpdated.profileData.preferences, "Call before delivery");

  const clearField = await request("PUT", `/api/crm/customers/${customer.id}`, token, {
    profileData: { occupation: "" },
  });
  assert.equal(clearField.status, 200);
  const cleared = await clearField.json() as {
    profileData: Record<string, unknown>;
  };
  assert.equal(cleared.profileData.dateOfBirth, "1992-04-17");
  assert.equal(cleared.profileData.maritalStatus, "married");
  assert.equal("occupation" in cleared.profileData, false);

  const [persisted] = await db.select({ profileData: customers.profileData })
    .from(customers).where(eq(customers.id, customer.id)).limit(1);
  const stored = persisted?.profileData as Record<string, unknown>;
  assert.equal(stored.dateOfBirth, "1992-04-17");
  assert.equal(stored.maritalStatus, "married");
  assert.equal("occupation" in stored, false);
});

test("CRM overview counts all customers even though its recent-customer preview is capped", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("overview-count"));
  const token = await createSession(owner.id);
  await db.insert(customers).values(Array.from({ length: 101 }, (_, index) => ({
    businessId: business.id,
    firstName: "Customer",
    lastName: String(index + 1),
    status: index === 100 ? "inactive" as const : "active" as const,
    profileData: {},
  })));
  await startTestServer();
  const response = await request("GET", "/api/crm/overview", token);
  assert.equal(response.status, 200);
  const result = await response.json() as {
    customers: unknown[];
    metrics: { totalCustomers: number; activeCustomers: number; openFollowUps: number };
  };
  assert.equal(result.customers.length, 100, "the preview remains intentionally capped");
  assert.equal(result.metrics.totalCustomers, 101, "the metric must count every business customer");
  assert.equal(result.metrics.activeCustomers, 100, "active count must not be limited to the preview");
});

test("customer summary returns business-wide active counts and currency-separated customer revenue", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("customer-summary"));
  const token = await createSession(owner.id);
  await db.insert(customers).values([
    { businessId: business.id, firstName: "A", lastName: "Active", status: "active", profileData: {} },
    { businessId: business.id, firstName: "I", lastName: "Inactive", status: "inactive", profileData: {} },
  ]);
  await startTestServer();
  const response = await request("GET", "/api/customers/summary", token);
  assert.equal(response.status, 200);
  const summary = await response.json() as {
    totalCustomers: number; activeCustomers: number; revenueByCurrency: Record<string, number>;
  };
  assert.equal(summary.totalCustomers, 2);
  assert.equal(summary.activeCustomers, 1);
  assert.deepEqual(summary.revenueByCurrency, {});
});


test("customer spend summary preserves PostgreSQL BIGINT precision", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("bigint-spend"));
  const [customer] = await db.insert(customers).values({
    businessId: business.id, firstName: "Exact", lastName: "Amount", status: "active", profileData: {},
  }).returning({ id: customers.id });
  const token = await createSession(owner.id);
  await db.execute(sql`INSERT INTO transactions
    (business_id, customer_id, reference, amount_minor, currency, type, status)
    VALUES (${business.id}::uuid, ${customer.id}::uuid, ${"CI-BIGINT-" + randomInt(100000,999999)},
      ${"9007199254740993123"}::bigint, 'GMD', 'payment', 'completed')`);
  await startTestServer();
  const response = await request("GET", `/api/customers/${customer.id}/spend-summary`, token);
  assert.equal(response.status, 200);
  const result = await response.json() as { spendByCurrency: Record<string, string> };
  assert.equal(result.spendByCurrency.GMD, "9007199254740993123");
});


test("customer spend summary keeps completed payment totals separate by currency", {
  skip: !databaseAcceptanceEnabled,
}, async () => {
  const owner = await createTestUser();
  const business = await createBusinessForUser(owner.id, businessInput("currency-safe-spend"));
  const [customer] = await db.insert(customers).values({
    businessId: business.id, firstName: "Currency", lastName: "Safe",
    status: "active", profileData: {},
  }).returning({ id: customers.id });
  const token = await createSession(owner.id);
  await db.execute(sql`INSERT INTO transactions
    (business_id, customer_id, reference, amount_minor, currency, type, status)
    VALUES
      (${business.id}::uuid, ${customer.id}::uuid, ${"CI-GMD-" + randomInt(100000,999999)}, 15000, 'GMD', 'payment', 'completed'),
      (${business.id}::uuid, ${customer.id}::uuid, ${"CI-USD-" + randomInt(100000,999999)}, 2000, 'USD', 'payment', 'completed'),
      (${business.id}::uuid, ${customer.id}::uuid, ${"CI-NGN-" + randomInt(100000,999999)}, 50000, 'NGN', 'payment', 'pending')`);
  await startTestServer();
  const response = await request("GET", `/api/customers/${customer.id}/spend-summary`, token);
  assert.equal(response.status, 200);
  const result = await response.json() as { spendByCurrency: Record<string, string> };
  assert.deepEqual(result.spendByCurrency, { GMD: "15000", USD: "2000" });
});
