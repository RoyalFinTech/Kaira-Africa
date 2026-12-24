import { Router, type IRouter } from "express";
import { z } from "zod";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db, users, businesses, customers, transactions, inventoryProducts, crmInteractions, dailyLedgerEntries } from "@workspace/db";
import { requireAdmin } from "../middlewares/auth";
import { fromMinorUnits } from "../lib/money";

const router: IRouter = Router();

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}


router.get("/admin/platform/records", requireAdmin, async (req, res) => {
  const pagesInput = z.object({
    usersPage: z.coerce.number().int().min(1).default(1),
    businessesPage: z.coerce.number().int().min(1).default(1),
    customersPage: z.coerce.number().int().min(1).default(1),
    transactionsPage: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  }).parse(req.query);
  const size = pagesInput.pageSize;

  const [
    userRows, businessRows, customerRows, transactionRows,
    [{ total: usersTotal }], [{ total: businessesTotal }],
    [{ total: customersTotal }], [{ total: transactionsTotal }],
  ] = await Promise.all([
    db.select({
      id: users.id, firstName: users.firstName, lastName: users.lastName, email: users.email,
      phoneCountryCode: users.phoneCountryCode, phoneNumber: users.phoneNumber, role: users.role,
      status: users.status, businessId: users.businessId, businessName: businesses.name, createdAt: users.createdAt,
    }).from(users).leftJoin(businesses, eq(businesses.id, users.businessId))
      .orderBy(desc(users.createdAt)).limit(size).offset((pagesInput.usersPage - 1) * size),
    db.select({
      id: businesses.id, name: businesses.name, type: businesses.type, industry: businesses.industry,
      country: businesses.country, city: businesses.city, phone: businesses.phone, email: businesses.email,
      status: businesses.status, createdAt: businesses.createdAt,
    }).from(businesses).orderBy(desc(businesses.createdAt))
      .limit(size).offset((pagesInput.businessesPage - 1) * size),
    db.select({
      id: customers.id, firstName: customers.firstName, lastName: customers.lastName,
      email: customers.email, phone: customers.phone, company: customers.company,
      status: customers.status, businessName: businesses.name, createdAt: customers.createdAt,
    }).from(customers).innerJoin(businesses, eq(businesses.id, customers.businessId))
      .orderBy(desc(customers.createdAt)).limit(size).offset((pagesInput.customersPage - 1) * size),
    db.select({
      id: transactions.id, reference: transactions.reference, amountMinor: transactions.amountMinor,
      currency: transactions.currency, type: transactions.type, status: transactions.status,
      description: transactions.description, businessName: businesses.name, createdAt: transactions.createdAt,
    }).from(transactions).innerJoin(businesses, eq(businesses.id, transactions.businessId))
      .orderBy(desc(transactions.createdAt)).limit(size).offset((pagesInput.transactionsPage - 1) * size),
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(businesses),
    db.select({ total: count() }).from(customers),
    db.select({ total: count() }).from(transactions),
  ]);

  res.json({
    users: userRows.map((row) => ({
      id: row.id, name: [row.firstName, row.lastName].filter(Boolean).join(" ") || "Name pending",
      email: row.email, phone: row.phoneCountryCode + " " + row.phoneNumber, role: row.role,
      status: row.status, businessName: row.businessName, createdAt: row.createdAt.toISOString(),
    })),
    businesses: businessRows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    customers: customerRows.map((row) => ({
      ...row, name: [row.firstName, row.lastName].filter(Boolean).join(" "),
      createdAt: row.createdAt.toISOString(),
    })),
    transactions: transactionRows.map((row) => ({
      ...row, amount: fromMinorUnits(Number(row.amountMinor), row.currency),
      createdAt: row.createdAt.toISOString(),
    })),
    pagination: {
      users: pageMeta(pagesInput.usersPage, size, Number(usersTotal)),
      businesses: pageMeta(pagesInput.businessesPage, size, Number(businessesTotal)),
      customers: pageMeta(pagesInput.customersPage, size, Number(customersTotal)),
      transactions: pageMeta(pagesInput.transactionsPage, size, Number(transactionsTotal)),
    },
  });
});

router.get("/admin/platform/overview", requireAdmin, async (_req, res) => {
  const since = new Date(); since.setDate(since.getDate() - 13);
  const results = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(businesses),
    db.select({ value: count() }).from(customers),
    db.select({ value: count() }).from(transactions),
    db.select({
      currency: transactions.currency,
      amountMinor: sql<string>`coalesce(sum(transactions.amount_minor), 0)`,
    }).from(transactions).where(and(eq(transactions.type, "payment"), eq(transactions.status, "completed"))).groupBy(transactions.currency),
    db.select({ label: transactions.status, value: count() }).from(transactions).groupBy(transactions.status),
    db.select({ label: businesses.country, value: count() }).from(businesses).groupBy(businesses.country).orderBy(desc(count())),
    db.select({
      currency: transactions.currency,
      label: sql<string>`to_char(date_trunc('day', transactions.created_at), 'YYYY-MM-DD')`,
      value: sql<string>`coalesce(sum(case when transactions.type = 'payment' and transactions.status = 'completed' then transactions.amount_minor else 0 end), 0)`,
    }).from(transactions).where(gte(transactions.createdAt, since))
      .groupBy(transactions.currency, sql.raw("date_trunc('day', transactions.created_at)"))
      .orderBy(sql.raw("date_trunc('day', transactions.created_at)")),
  ]);
  const userCount = results[0][0]?.value ?? 0, businessCount = results[1][0]?.value ?? 0, customerCount = results[2][0]?.value ?? 0;
  const transactionCount = results[3][0]?.value ?? 0;
  const trendGroups = new Map<string, Array<{label:string;value:number}>>();
  for (const row of results[7]) {
    const points = trendGroups.get(row.currency) ?? [];
    points.push({label:String(row.label),value:fromMinorUnits(Number(row.value),row.currency)});
    trendGroups.set(row.currency,points);
  }
  res.json({
    metrics: { users: Number(userCount), businesses: Number(businessCount), customers: Number(customerCount), transactions: Number(transactionCount) },
    revenueByCurrency: results[4].map((row) => ({currency:row.currency,amountMinor:String(row.amountMinor)})),
    transactionsByStatus: results[5].map((r) => ({ label: r.label, value: Number(r.value) })),
    businessesByCountry: results[6].map((r) => ({ label: r.label || "Unknown", value: Number(r.value) })),
    revenueTrendByCurrency: [...trendGroups.entries()].map(([currency,points])=>({currency,points})),
  });
});

router.get("/admin/platform/crm", requireAdmin, async (req, res) => {
  const { page, pageSize } = pageQuery.parse(req.query);
  const [rows, [{ total }]] = await Promise.all([
    db.select({
      customerId: customers.id, customerName: sql.raw("concat(customers.first_name, ' ', customers.last_name)"),
      businessName: businesses.name, phone: customers.phone, email: customers.email,
      customerStatus: customers.status, createdAt: customers.createdAt,
      interactionCount: sql.raw("count(crm_interactions.id)"),
    }).from(customers).innerJoin(businesses, eq(businesses.id, customers.businessId))
      .leftJoin(crmInteractions, eq(crmInteractions.customerId, customers.id))
      .groupBy(customers.id, businesses.id).orderBy(desc(customers.createdAt))
      .limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(customers),
  ]);
  res.json({
    data: rows.map((r) => ({ ...r, customerName: String(r.customerName), interactionCount: Number(r.interactionCount), createdAt: r.createdAt.toISOString() })),
    pagination: pageMeta(page, pageSize, Number(total)),
  });
});

router.get("/admin/platform/daily-ledger", requireAdmin, async (req, res) => {
  const { page, pageSize } = pageQuery.parse(req.query);
  const offset = (page - 1) * pageSize;
  const [rows, [countRow], summaryRows] = await Promise.all([
    db.select({
      id: dailyLedgerEntries.id,
      businessId: dailyLedgerEntries.businessId,
      businessName: businesses.name,
      entryType: dailyLedgerEntries.entryType,
      description: dailyLedgerEntries.description,
      category: dailyLedgerEntries.category,
      amountMinor: dailyLedgerEntries.amountMinor,
      balanceMinor: dailyLedgerEntries.balanceMinor,
      currency: dailyLedgerEntries.currency,
      customerName: dailyLedgerEntries.customerName,
      dueDate: dailyLedgerEntries.dueDate,
      status: dailyLedgerEntries.status,
      recordedDate: dailyLedgerEntries.recordedDate,
      createdAt: dailyLedgerEntries.createdAt,
    }).from(dailyLedgerEntries)
      .innerJoin(businesses, eq(businesses.id, dailyLedgerEntries.businessId))
      .orderBy(desc(dailyLedgerEntries.recordedDate), desc(dailyLedgerEntries.createdAt))
      .limit(pageSize).offset(offset),
    db.select({ total: count() }).from(dailyLedgerEntries),
    db.select({
      currency: dailyLedgerEntries.currency,
      salesMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'sale' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)`,
      expenseMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'expense' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)`,
      unpaidDebtMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'debt' and ${dailyLedgerEntries.status} = 'unpaid' then coalesce(${dailyLedgerEntries.balanceMinor}, ${dailyLedgerEntries.amountMinor}) else 0 end), 0)`,
    }).from(dailyLedgerEntries).groupBy(dailyLedgerEntries.currency),
  ]);
  res.json({
    data: rows.map((row) => ({
      ...row,
      amount: fromMinorUnits(Number(row.amountMinor), row.currency),
      balance: row.entryType === "debt" ? fromMinorUnits(Number(row.balanceMinor ?? row.amountMinor), row.currency) : null,
      createdAt: row.createdAt.toISOString(),
    })),
    pagination: pageMeta(page, pageSize, Number(countRow.total)),
    summaryByCurrency: summaryRows.map((row) => ({
      currency: row.currency,
      salesMinor: String(row.salesMinor),
      expenseMinor: String(row.expenseMinor),
      unpaidDebtMinor: String(row.unpaidDebtMinor),
    })),
  });
});

router.get("/admin/platform/inventory", requireAdmin, async (req, res) => {
  const { page, pageSize } = pageQuery.parse(req.query);
  const [rows, [countRow], summaryRows] = await Promise.all([
    db.select({
      id: inventoryProducts.id, name: inventoryProducts.name, sku: inventoryProducts.sku,
      businessName: businesses.name, quantity: inventoryProducts.quantity, reorderLevel: inventoryProducts.reorderLevel,
      currency: inventoryProducts.currency,
      inventoryValueMinor: sql<string>`(inventory_products.quantity * inventory_products.unit_cost_minor)`,
    }).from(inventoryProducts).innerJoin(businesses, eq(businesses.id, inventoryProducts.businessId))
      .orderBy(inventoryProducts.quantity).limit(pageSize).offset((page - 1) * pageSize),
    db.select({
      total: count(),
      lowStock: sql<number>`coalesce(sum(case when ${inventoryProducts.quantity} <= ${inventoryProducts.reorderLevel} then 1 else 0 end), 0)`,
    }).from(inventoryProducts),
    db.select({
      currency: inventoryProducts.currency,
      totalValueMinor: sql<string>`coalesce(sum(${inventoryProducts.quantity} * ${inventoryProducts.unitCostMinor}), 0)`,
    }).from(inventoryProducts).groupBy(inventoryProducts.currency),
  ]);
  res.json({
    data: rows.map((r) => ({ ...r, inventoryValueMinor: String(r.inventoryValueMinor) })),
    pagination: pageMeta(page, pageSize, Number(countRow.total)),
    summary: {
      totalProducts: Number(countRow.total),
      lowStockProducts: Number(countRow.lowStock),
      totalValueByCurrency: summaryRows.map((row) => ({ currency: row.currency, totalValueMinor: String(row.totalValueMinor) })),
    },
  });
});

export default router;
