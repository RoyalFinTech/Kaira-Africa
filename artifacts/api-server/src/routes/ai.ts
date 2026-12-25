import { Router, type IRouter } from "express";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db, aiInsights, inventoryProducts, dailyLedgerEntries } from "@workspace/db";
import { requireUser, requireBusiness } from "../middlewares/auth";
import { getRevenueAnalytics, getCustomerAnalytics, getTransactionAnalytics } from "../repositories/analytics";
import { formatMinorUnitsExact } from "../lib/ai-currency-summary";

const router: IRouter = Router();

async function inventorySnapshot(businessId: string) {
  const rows = await db.select({
    currency: inventoryProducts.currency,
    products: sql<number>`count(*)`,
    lowStock: sql<number>`count(*) filter (where ${inventoryProducts.quantity} <= ${inventoryProducts.reorderLevel})`,
    inventoryValueMinor: sql<string>`coalesce(sum(${inventoryProducts.quantity}::numeric * ${inventoryProducts.unitCostMinor}::numeric), 0)::text`,
  }).from(inventoryProducts).where(and(
    eq(inventoryProducts.businessId, businessId),
    eq(inventoryProducts.active, true),
  )).groupBy(inventoryProducts.currency).orderBy(inventoryProducts.currency);

  return {
    products: rows.reduce((total, row) => total + Number(row.products), 0),
    lowStock: rows.reduce((total, row) => total + Number(row.lowStock), 0),
    inventoryValueByCurrency: rows.map((row) => ({
      currency: row.currency,
      inventoryValueMinor: row.inventoryValueMinor,
    })),
  };
}

async function generateModelSummaries(metrics: Record<string, unknown>): Promise<Array<{ kind: string; title: string; summary: string }> | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        instructions: "You are Kaira Africa's business analyst. Return exactly four concise, practical insights for sales, customers, inventory and transactions. Use only supplied aggregate metrics. Revenue and transaction volume are GMD-only dashboard metrics. Daily Ledger and inventory values are supplied as currency-partitioned integer minor-unit strings; preserve each currency partition and do not add, compare, or relabel unlike currencies. Do not convert minor units to major units or restate them as major amounts. Unpaid receivables are not cash received. Never invent figures or claim causation. Output one JSON object with an insights array whose items contain kind, title and summary.",
        input: JSON.stringify(metrics),
        max_output_tokens: 700,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.warn("[ai] Model request returned HTTP " + response.status + "; using rules-based insights.");
      return null;
    }
    const body = await response.json() as {
      output_text?: string;
      output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
    };
    const text = body.output_text ?? (body.output ?? [])
      .flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text" && typeof item.text === "string")
      .map((item) => item.text as string).join("");
    const parsed = JSON.parse(text) as { insights?: Array<{ kind?: string; title?: string; summary?: string }> };
    if (!Array.isArray(parsed.insights) || parsed.insights.length !== 4) return null;
    const allowed = ["sales", "customers", "inventory", "transactions"];
    const insights = parsed.insights;
    if (new Set(insights.map((x) => x.kind)).size !== 4 ||
        insights.some((x) => !x.kind || !allowed.includes(x.kind) ||
          typeof x.title !== "string" || !x.title.trim() ||
          typeof x.summary !== "string" || !x.summary.trim())) return null;
    return insights as Array<{ kind: string; title: string; summary: string }>;
  } catch (error) {
    console.warn("[ai] Model narrative unavailable; using rules-based insights.", error instanceof Error ? error.name : "UnknownError");
    return null;
  }
}

router.post("/ai/insights/generate", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const now = new Date();
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const periodEnd = now.toISOString().slice(0, 10);
  const [revenue, customers, transactions, inventory, ledgerTotals, outstandingLedgerTotals] = await Promise.all([
    getRevenueAnalytics(businessId, "month"), getCustomerAnalytics(businessId, "month"),
    getTransactionAnalytics(businessId, "month"), inventorySnapshot(businessId),
    db.select({
      currency: dailyLedgerEntries.currency,
      salesMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'sale' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)::text`,
      expenseMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'expense' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)::text`,
      debtPaymentMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'debt_payment' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)::text`,
      otherIncomeMinor: sql<string>`coalesce(sum(case when ${dailyLedgerEntries.entryType} = 'other_income' then ${dailyLedgerEntries.amountMinor} else 0 end), 0)::text`,
      count: sql<number>`count(*)`,
    }).from(dailyLedgerEntries).where(and(
      eq(dailyLedgerEntries.businessId, businessId),
      gte(dailyLedgerEntries.recordedDate, periodStart),
      lte(dailyLedgerEntries.recordedDate, periodEnd),
      eq(dailyLedgerEntries.status, "recorded"),
      sql`${dailyLedgerEntries.entryType} in ('sale','expense','debt_payment','other_income')`,
    )).groupBy(dailyLedgerEntries.currency).orderBy(dailyLedgerEntries.currency),
    db.select({
      currency: dailyLedgerEntries.currency,
      outstandingMinor: sql<string>`coalesce(sum(coalesce(${dailyLedgerEntries.balanceMinor}, ${dailyLedgerEntries.amountMinor})), 0)::text`,
    }).from(dailyLedgerEntries).where(and(
      eq(dailyLedgerEntries.businessId, businessId),
      eq(dailyLedgerEntries.entryType, "debt"),
      eq(dailyLedgerEntries.status, "unpaid"),
    )).groupBy(dailyLedgerEntries.currency).orderBy(dailyLedgerEntries.currency),
  ]);
  const ledgerByCurrency = new Map<string, {
    recordedSalesMinor: string;
    recordedExpensesMinor: string;
    debtPaymentsReceivedMinor: string;
    otherIncomeMinor: string;
    outstandingReceivablesMinor: string;
    records: number;
  }>();
  for (const row of ledgerTotals) {
    ledgerByCurrency.set(row.currency, {
      recordedSalesMinor: row.salesMinor,
      recordedExpensesMinor: row.expenseMinor,
      debtPaymentsReceivedMinor: row.debtPaymentMinor,
      otherIncomeMinor: row.otherIncomeMinor,
      outstandingReceivablesMinor: "0",
      records: Number(row.count),
    });
  }
  for (const row of outstandingLedgerTotals) {
    const current = ledgerByCurrency.get(row.currency) ?? {
      recordedSalesMinor: "0",
      recordedExpensesMinor: "0",
      debtPaymentsReceivedMinor: "0",
      otherIncomeMinor: "0",
      outstandingReceivablesMinor: "0",
      records: 0,
    };
    current.outstandingReceivablesMinor = row.outstandingMinor;
    ledgerByCurrency.set(row.currency, current);
  }
  const dailyLedger = {
    currencies: [...ledgerByCurrency.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, values]) => ({
      currency,
      ...values,
    })),
    records: [...ledgerByCurrency.values()].reduce((total, row) => total + row.records, 0),
    periodStart,
    periodEnd,
    source: "recorded Daily Ledger entries; unpaid debt shown separately",
  };
  const dailyLedgerSummary = dailyLedger.currencies.length
    ? dailyLedger.currencies.map((row) =>
      row.currency + ": sales " + formatMinorUnitsExact(row.recordedSalesMinor, row.currency) +
      ", expenses " + formatMinorUnitsExact(row.recordedExpensesMinor, row.currency) +
      ", debt payments received " + formatMinorUnitsExact(row.debtPaymentsReceivedMinor, row.currency) +
      ", other income " + formatMinorUnitsExact(row.otherIncomeMinor, row.currency) +
      ", unpaid receivables " + formatMinorUnitsExact(row.outstandingReceivablesMinor, row.currency),
    ).join("; ")
    : "No recorded Daily Ledger cash activity or unpaid receivables were found for the business.";
  const generated = [
    { kind: "sales", title: dailyLedger.currencies.length > 0 ? "Daily Ledger currency-separated review" : revenue.changePercent >= 0 ? "Revenue momentum is positive" : "Revenue needs attention",
      summary: dailyLedger.currencies.length > 0
        ? "Recorded Daily Ledger activity is separated by currency for " + periodStart + " through " + periodEnd + ": " + dailyLedgerSummary + ". Unpaid receivables are not cash received. Review each currency separately and confirm ledger completeness."
        : "GMD revenue for this period is " + revenue.total.toLocaleString("en-GM", { maximumFractionDigits: 2 }) + " GMD, " + Math.abs(revenue.changePercent) + "% " + (revenue.changePercent >= 0 ? "above" : "below") + " the previous period. No recorded Daily Ledger cash activity was found.",
      payload: { changePercent: revenue.changePercent, total: revenue.total, dailyLedger } },
    { kind: "customers", title: "Customer base signal",
      summary: String(customers.total) + " customers were added in the selected period, with a " + String(customers.changePercent) + "% change from the prior period.",
      payload: { total: customers.total, changePercent: customers.changePercent } },
    { kind: "inventory", title: inventory.lowStock ? "Inventory reorder watch" : "Inventory is healthy",
      summary: inventory.lowStock ? String(inventory.lowStock) + " products are at or below their reorder level. Review these items before the next sales cycle. Inventory cost values, where present, remain separated by product currency." : "No products are currently at or below their configured reorder level. Inventory cost values remain separated by product currency.",
      payload: inventory },
    { kind: "transactions", title: "Transaction pattern",
      summary: String(transactions.total) + " transactions were recorded across currencies in this period. The legacy transaction-volume metric is GMD-only and equals " + transactions.volume.toLocaleString("en-GM", { maximumFractionDigits: 2 }) + " GMD. Daily Ledger receivables and receipts are shown separately by currency in the sales insight; reconcile outstanding balances against debtor records.",
      payload: { total: transactions.total, volume: transactions.volume, dailyLedger } },
  ];
  // The model receives only aggregate metrics, never customer names or contact details.
  const modelInsights = await generateModelSummaries({
    period: "current UTC calendar month through today compared with the prior period",
    revenue: { total: revenue.total, changePercent: revenue.changePercent },
    customers: { total: customers.total, changePercent: customers.changePercent },
    transactions: { total: transactions.total, volume: transactions.volume },
    inventory,
    dailyLedger,
  });
  const source = modelInsights ? "openai" : "rules";
  if (modelInsights) {
    for (const item of generated) {
      const modelItem = modelInsights.find((candidate) => candidate.kind === item.kind);
      if (modelItem) {
        item.title = modelItem.title!;
        item.summary = modelItem.summary!;
      }
    }
  }
  const rows = await Promise.all(generated.map((x) => db.insert(aiInsights).values({
    businessId, kind: x.kind, title: x.title, summary: x.summary,
    payload: { ...(x.payload as Record<string, unknown>), source },
  }).returning()));
  res.status(201).json(rows.map(([row]) => ({ ...row, generatedAt: row.generatedAt.toISOString(), createdAt: row.createdAt.toISOString() })));
});

router.get("/ai/insights", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const rows = await db.select().from(aiInsights).where(eq(aiInsights.businessId, businessId)).orderBy(desc(aiInsights.generatedAt)).limit(20);
  res.json(rows.map((row) => ({ ...row, generatedAt: row.generatedAt.toISOString(), createdAt: row.createdAt.toISOString() })));
});

export default router;
