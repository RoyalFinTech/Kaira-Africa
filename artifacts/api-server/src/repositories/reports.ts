import { createHash } from "node:crypto";
import { and, count, desc, eq, gte, lt, max, sql } from "drizzle-orm";
import {
  db, reports, reportSnapshots, transactions, customers, activityLogs, dailyLedgerEntries, inventoryProducts, inventoryMovements, savingsGoals, savingsEntries, investmentPlans, investmentDailyRecords, type Report,
} from "@workspace/db";

const REPORT_LABELS: Record<string, string> = {
  revenue: "Revenue Report", transaction: "Transaction Report",
  customer: "Customer Report", activity: "Activity Report", daily_ledger: "Daily Ledger Report", inventory: "Inventory Report",
  savings: "Savings Report", investment: "Investment Report",
};
const METHOD_VERSION = "reports.aggregate.v1";
const MINIMUM_PRIVACY_CELL = 5;

function timestampToIso(value: unknown): string | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function resolveRange(input: { period: string; startDate?: string; endDate?: string }, capturedAt: Date) {
  if (input.startDate && input.endDate) {
    const start = new Date(input.startDate);
    const rawEnd = new Date(input.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(rawEnd.getTime())) throw new Error("Report date range contains an invalid date.");
    // Existing date-only end dates are inclusive; persist/query the normalized half-open interval.
    const end = /^\d{4}-\d{2}-\d{2}$/.test(input.endDate)
      ? new Date(Date.UTC(rawEnd.getUTCFullYear(), rawEnd.getUTCMonth(), rawEnd.getUTCDate() + 1))
      : rawEnd;
    if (start >= end) throw new Error("Report end date must be after its start date.");
    return { start, end };
  }
  if (input.startDate || input.endDate) throw new Error("Provide both startDate and endDate, or neither.");
  const end = new Date(capturedAt);
  const start = new Date(end);
  switch (input.period) {
    case "week": start.setUTCDate(start.getUTCDate() - 7); break;
    case "month": start.setUTCDate(start.getUTCDate() - 30); break;
    case "quarter": start.setUTCDate(start.getUTCDate() - 90); break;
    case "year": start.setUTCFullYear(start.getUTCFullYear() - 1); break;
    default: throw new Error("Unsupported report period.");
  }
  return { start, end };
}

export async function listReports(businessId: string): Promise<Report[]> {
  return db.select().from(reports).where(eq(reports.businessId, businessId)).orderBy(desc(reports.createdAt));
}

/** Aggregate-only report evidence captured with one consistent PostgreSQL view. */
export async function generateReport(
  businessId: string,
  input: { type: Report["type"]; period: string; startDate?: string; endDate?: string; currency?: string; actorUserId?: string },
): Promise<Report> {
  if (input.type === "team") throw new Error("Team reports are not yet backed by an approved source dataset.");

  return db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"));
    const capturedAt = new Date();
    const range = resolveRange(input, capturedAt);
    const timezone = "UTC";
    const filters: Record<string, string> = {
      period: input.period, timezone, currency: input.currency ?? "ALL",
      startInclusive: range.start.toISOString(),
      endExclusive: range.end.toISOString(),
      rangeSemantics: "[start,end)",
    };
    const sourceTables: string[] = [];
    let description = "";
    let payload: Record<string, unknown>;
    let suppressedSmallCells = 0;

    if (input.type === "revenue") {
      sourceTables.push("transactions");
      const rows = await tx.select({
        currency: transactions.currency,
        amountMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::text`,
        paymentCount: count(),
      }).from(transactions).where(and(
        eq(transactions.businessId, businessId), eq(transactions.status, "completed"),
        eq(transactions.type, "payment"), gte(transactions.createdAt, range.start),
        lt(transactions.createdAt, range.end),
        ...(input.currency && input.currency !== "ALL" ? [eq(transactions.currency, input.currency)] : []),
      )).groupBy(transactions.currency).orderBy(transactions.currency);
      const paymentCount = rows.reduce((total, row) => total + row.paymentCount, 0);
      payload = {
        schemaVersion: 1, metrics: { paymentCount, currencyCount: rows.length },
        tables: [{
          name: "Completed payment totals by currency",
          columns: ["Currency", "Amount (minor units)", "Payments"],
          rows: rows.map(row => [row.currency, row.amountMinor, row.paymentCount]),
        }],
      };
      description = rows.length
        ? `Completed payments: ${rows.map(row => `${row.currency} ${row.amountMinor} minor units (${row.paymentCount} payments)`).join("; ")}.`
        : "No completed payments were recorded in the selected period.";
    } else if (input.type === "transaction") {
      sourceTables.push("transactions");
      const rows = await tx.select({
        currency: transactions.currency, type: transactions.type, status: transactions.status,
        amountMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::text`,
        recordCount: count(),
      }).from(transactions).where(and(
        eq(transactions.businessId, businessId), gte(transactions.createdAt, range.start),
        lt(transactions.createdAt, range.end),
        ...(input.currency && input.currency !== "ALL" ? [eq(transactions.currency, input.currency)] : []),
      )).groupBy(transactions.currency, transactions.type, transactions.status)
        .orderBy(transactions.currency, transactions.type, transactions.status);
      const recordCount = rows.reduce((total, row) => total + row.recordCount, 0);
      payload = {
        schemaVersion: 1, metrics: { recordCount, groupCount: rows.length },
        tables: [{
          name: "Transactions by currency, type and status",
          columns: ["Currency", "Type", "Status", "Amount (minor units)", "Records"],
          rows: rows.map(row => [row.currency, row.type, row.status, row.amountMinor, row.recordCount]),
        }],
      };
      description = `${recordCount} transactions across ${rows.length} currency/type/status groups in the selected period.`;
    } else if (input.type === "customer") {
      sourceTables.push("customers");
      const [totals] = await tx.select({ customerCount: count() }).from(customers).where(and(
        eq(customers.businessId, businessId), gte(customers.createdAt, range.start), lt(customers.createdAt, range.end),
      ));
      const countryRows = await tx.select({ country: customers.country, customerCount: count() })
        .from(customers).where(and(
          eq(customers.businessId, businessId), gte(customers.createdAt, range.start), lt(customers.createdAt, range.end),
        )).groupBy(customers.country).orderBy(customers.country);
      const visibleRows = countryRows.filter(row => row.customerCount >= MINIMUM_PRIVACY_CELL);
      suppressedSmallCells = countryRows.filter(row => row.customerCount < MINIMUM_PRIVACY_CELL)
        .reduce((total, row) => total + row.customerCount, 0);
      const privacyRows: Array<Array<string | number>> = visibleRows.map(row => [row.country ?? "Unknown", row.customerCount]);
      if (suppressedSmallCells > 0) privacyRows.push(["Suppressed", suppressedSmallCells]);
      payload = {
        schemaVersion: 1, metrics: { customerCount: totals.customerCount, countryGroups: privacyRows.length },
        tables: [{
          name: "New customers by country (small cells suppressed)",
          columns: ["Country", "Customers"], rows: privacyRows,
        }],
        privacy: { minimumCellSize: MINIMUM_PRIVACY_CELL, suppressedCustomerCount: suppressedSmallCells },
      };
      description = `${totals.customerCount} new customers in the selected period; small country groups are suppressed.`;
    } else if (input.type === "daily_ledger") {
      sourceTables.push("daily_ledger_entries");
      const startDate = range.start.toISOString().slice(0, 10);
      // resolveRange already normalizes date-only custom ranges to an exclusive next-day boundary.
      // Period ranges end at the current instant, so include that calendar date in date-based ledger rows.
      const endBoundary = range.end;
      const hasTimeComponent = endBoundary.getUTCHours() !== 0 || endBoundary.getUTCMinutes() !== 0
        || endBoundary.getUTCSeconds() !== 0 || endBoundary.getUTCMilliseconds() !== 0;
      const endDateExclusive = hasTimeComponent
        ? new Date(Date.UTC(endBoundary.getUTCFullYear(), endBoundary.getUTCMonth(), endBoundary.getUTCDate() + 1)).toISOString().slice(0, 10)
        : endBoundary.toISOString().slice(0, 10);
      const currencyFilter = input.currency && input.currency !== "ALL"
        ? [eq(dailyLedgerEntries.currency, input.currency)] : [];
      const cashRows = await tx.select({
        currency: dailyLedgerEntries.currency,
        entryType: dailyLedgerEntries.entryType,
        status: dailyLedgerEntries.status,
        amountMinor: sql<string>`coalesce(sum(${dailyLedgerEntries.amountMinor}), 0)::text`,
        recordCount: count(),
      }).from(dailyLedgerEntries).where(and(
        eq(dailyLedgerEntries.businessId, businessId),
        gte(dailyLedgerEntries.recordedDate, startDate),
        lt(dailyLedgerEntries.recordedDate, endDateExclusive),
        eq(dailyLedgerEntries.status, "recorded"),
        sql`${dailyLedgerEntries.entryType} in ('sale','expense','debt_payment','other_income')`,
        ...currencyFilter,
      )).groupBy(dailyLedgerEntries.currency, dailyLedgerEntries.entryType, dailyLedgerEntries.status)
        .orderBy(dailyLedgerEntries.currency, dailyLedgerEntries.entryType, dailyLedgerEntries.status);
      const receivableRows = await tx.select({
        currency: dailyLedgerEntries.currency,
        status: dailyLedgerEntries.status,
        amountMinor: sql<string>`coalesce(sum(coalesce(${dailyLedgerEntries.balanceMinor}, ${dailyLedgerEntries.amountMinor})), 0)::text`,
        recordCount: count(),
      }).from(dailyLedgerEntries).where(and(
        eq(dailyLedgerEntries.businessId, businessId),
        eq(dailyLedgerEntries.entryType, "debt"),
        eq(dailyLedgerEntries.status, "unpaid"),
        ...currencyFilter,
      )).groupBy(dailyLedgerEntries.currency, dailyLedgerEntries.status)
        .orderBy(dailyLedgerEntries.currency, dailyLedgerEntries.status);
      const cashCount = cashRows.reduce((total, row) => total + row.recordCount, 0);
      const receivableCount = receivableRows.reduce((total, row) => total + row.recordCount, 0);
      payload = {
        schemaVersion: 1,
        metrics: { cashActivityCount: cashCount, receivableEntryCount: receivableCount, currencyCount: new Set([...cashRows, ...receivableRows].map(row => row.currency)).size },
        tables: [
          {
            name: "Recorded cash activity by currency, type and status",
            columns: ["Currency", "Entry type", "Status", "Amount (minor units)", "Records"],
            rows: cashRows.map(row => [row.currency, row.entryType, row.status, row.amountMinor, row.recordCount]),
          },
          {
            name: "Current unpaid receivables (excluded from cash activity)",
            columns: ["Currency", "Status", "Amount (minor units)", "Records"],
            rows: receivableRows.map(row => [row.currency, row.status, row.amountMinor, row.recordCount]),
          },
        ],
      };
      description = `${cashCount} recorded cash-activity entries in the selected period and ${receivableCount} current unpaid receivable entries. Receivable balances are reported separately and are not counted as cash received.`;
    } else if (input.type === "inventory") {
      sourceTables.push("inventory_products", "inventory_movements");
      const currencyFilter = input.currency && input.currency !== "ALL"
        ? [eq(inventoryProducts.currency, input.currency)] : [];
      const stockRows = await tx.select({
        currency: inventoryProducts.currency,
        productCount: count(),
        totalUnits: sql<string>`coalesce(sum(${inventoryProducts.quantity}), 0)::text`,
        costValueMinor: sql<string>`coalesce(sum(${inventoryProducts.quantity}::numeric * ${inventoryProducts.unitCostMinor}::numeric), 0)::text`,
        retailValueMinor: sql<string>`coalesce(sum(${inventoryProducts.quantity}::numeric * ${inventoryProducts.salePriceMinor}::numeric), 0)::text`,
        reorderRiskCount: sql<number>`count(*) filter (where ${inventoryProducts.quantity} <= ${inventoryProducts.reorderLevel})::int`,
      }).from(inventoryProducts).where(and(
        eq(inventoryProducts.businessId, businessId), eq(inventoryProducts.active, true), ...currencyFilter,
      )).groupBy(inventoryProducts.currency).orderBy(inventoryProducts.currency);
      const movementStartDate = range.start.toISOString().slice(0, 10);
      const movementEndBoundary = range.end;
      const movementEndHasTime = movementEndBoundary.getUTCHours() !== 0 || movementEndBoundary.getUTCMinutes() !== 0
        || movementEndBoundary.getUTCSeconds() !== 0 || movementEndBoundary.getUTCMilliseconds() !== 0;
      const movementEndDateExclusive = movementEndHasTime
        ? new Date(Date.UTC(movementEndBoundary.getUTCFullYear(), movementEndBoundary.getUTCMonth(), movementEndBoundary.getUTCDate() + 1)).toISOString().slice(0, 10)
        : movementEndBoundary.toISOString().slice(0, 10);
      const movementRows = await tx.select({
        currency: inventoryProducts.currency,
        movementType: inventoryMovements.type,
        movementCount: count(),
        netQuantityDelta: sql<string>`coalesce(sum(${inventoryMovements.quantityDelta}), 0)::text`,
        incomingUnits: sql<string>`coalesce(sum(greatest(${inventoryMovements.quantityDelta}, 0)), 0)::text`,
        outgoingUnits: sql<string>`coalesce(sum(abs(least(${inventoryMovements.quantityDelta}, 0))), 0)::text`,
      }).from(inventoryMovements).innerJoin(inventoryProducts, and(
        eq(inventoryMovements.productId, inventoryProducts.id),
        eq(inventoryMovements.businessId, inventoryProducts.businessId),
      )).where(and(
        eq(inventoryMovements.businessId, businessId),
        gte(inventoryMovements.movementDate, movementStartDate), lt(inventoryMovements.movementDate, movementEndDateExclusive),
        ...currencyFilter,
      )).groupBy(inventoryProducts.currency, inventoryMovements.type)
        .orderBy(inventoryProducts.currency, inventoryMovements.type);
      const productCount = stockRows.reduce((n, row) => n + row.productCount, 0);
      const reorderRiskCount = stockRows.reduce((n, row) => n + row.reorderRiskCount, 0);
      payload = {
        schemaVersion: 1,
        metrics: { activeProductCount: productCount, reorderRiskCount, movementGroupCount: movementRows.length },
        tables: [
          { name: "Current active stock by currency (valuation uses current unit cost and sale price)",
            columns: ["Currency", "Products", "Units on hand", "Cost value (minor units)", "Retail value (minor units)", "At/below reorder level"],
            rows: stockRows.map(row => [row.currency, row.productCount, row.totalUnits, row.costValueMinor, row.retailValueMinor, row.reorderRiskCount]) },
          { name: "Inventory movements in selected period",
            columns: ["Currency", "Movement type", "Movements", "Incoming units", "Outgoing units", "Net quantity change"],
            rows: movementRows.map(row => [row.currency, row.movementType, row.movementCount, row.incomingUnits, row.outgoingUnits, row.netQuantityDelta]) },
        ],
      };
      description = `${productCount} active products across ${stockRows.length} currencies; ${reorderRiskCount} products are at or below reorder level. Movement activity is reported separately from stock valuation.`;
    } else if (input.type === "savings") {
      sourceTables.push("savings_goals", "savings_entries");
      const startDate = range.start.toISOString().slice(0, 10);
      const endBoundary = range.end;
      const hasTimeComponent = endBoundary.getUTCHours() !== 0 || endBoundary.getUTCMinutes() !== 0
        || endBoundary.getUTCSeconds() !== 0 || endBoundary.getUTCMilliseconds() !== 0;
      const endDateExclusive = hasTimeComponent
        ? new Date(Date.UTC(endBoundary.getUTCFullYear(), endBoundary.getUTCMonth(), endBoundary.getUTCDate() + 1)).toISOString().slice(0, 10)
        : endBoundary.toISOString().slice(0, 10);
      const currencyFilter = input.currency && input.currency !== "ALL"
        ? [eq(savingsEntries.currency, input.currency)] : [];
      const periodRows = await tx.select({
        currency: savingsEntries.currency, entryType: savingsEntries.entryType,
        amountMinor: sql<string>`coalesce(sum(${savingsEntries.amountMinor}::numeric), 0)::text`,
        recordCount: count(),
      }).from(savingsEntries).where(and(
        eq(savingsEntries.businessId, businessId), gte(savingsEntries.savedDate, startDate),
        lt(savingsEntries.savedDate, endDateExclusive), ...currencyFilter,
      )).groupBy(savingsEntries.currency, savingsEntries.entryType)
        .orderBy(savingsEntries.currency, savingsEntries.entryType);
      const goalRows = await tx.select({
        currency: savingsGoals.currency, goalCount: count(),
        targetMinor: sql<string>`coalesce(sum(${savingsGoals.targetMinor}::numeric), 0)::text`,
      }).from(savingsGoals).where(and(
        eq(savingsGoals.businessId, businessId),
        ...(input.currency && input.currency !== "ALL" ? [eq(savingsGoals.currency, input.currency)] : []),
      )).groupBy(savingsGoals.currency).orderBy(savingsGoals.currency);
      const lifetimeRows = await tx.select({
        currency: savingsEntries.currency, entryType: savingsEntries.entryType,
        amountMinor: sql<string>`coalesce(sum(${savingsEntries.amountMinor}::numeric), 0)::text`,
      }).from(savingsEntries).where(and(
        eq(savingsEntries.businessId, businessId),
        ...(input.currency && input.currency !== "ALL" ? [eq(savingsEntries.currency, input.currency)] : []),
      )).groupBy(savingsEntries.currency, savingsEntries.entryType)
        .orderBy(savingsEntries.currency, savingsEntries.entryType);
      const balances = new Map<string, { deposits: bigint; withdrawals: bigint }>();
      for (const row of lifetimeRows) {
        const current = balances.get(row.currency) ?? { deposits: 0n, withdrawals: 0n };
        if (row.entryType === "deposit") current.deposits += BigInt(row.amountMinor);
        else if (row.entryType === "withdrawal") current.withdrawals += BigInt(row.amountMinor);
        balances.set(row.currency, current);
      }
      const balanceCurrencies = new Set([...goalRows.map(row => row.currency), ...balances.keys()]);
      const goalBalanceRows = [...balanceCurrencies].sort().map(currency => {
        const goal = goalRows.find(row => row.currency === currency);
        const balance = balances.get(currency) ?? { deposits: 0n, withdrawals: 0n };
        return [currency, goal?.goalCount ?? 0, goal?.targetMinor ?? "0", balance.deposits.toString(), balance.withdrawals.toString(), (balance.deposits - balance.withdrawals).toString()];
      });
      const entryCount = periodRows.reduce((total, row) => total + row.recordCount, 0);
      const goalCount = goalRows.reduce((total, row) => total + row.goalCount, 0);
      payload = {
        schemaVersion: 1, metrics: { periodEntryCount: entryCount, currentGoalCount: goalCount, currencyCount: balanceCurrencies.size },
        tables: [
          { name: "Recorded savings activity in selected period", columns: ["Currency", "Entry type", "Amount (minor units)", "Entries"], rows: periodRows.map(row => [row.currency, row.entryType, row.amountMinor, row.recordCount]) },
          { name: "Current goals and lifetime recorded balances (not external wallet balances)", columns: ["Currency", "Goals", "Target (minor units)", "Lifetime deposits", "Lifetime withdrawals", "Net recorded savings"], rows: goalBalanceRows },
        ],
      };
      description = `${entryCount} recorded savings entries in the selected period across ${periodRows.length} currency/type groups; ${goalCount} current savings goals. Goal balances use the full recorded savings ledger and remain separated by currency.`;
    } else if (input.type === "investment") {
      sourceTables.push("investment_plans", "investment_daily_records");
      const currencyFilter = input.currency && input.currency !== "ALL"
        ? [eq(investmentPlans.currency, input.currency)] : [];
      const planRows = await tx.select({
        currency: investmentPlans.currency, planCount: count(),
        initialInvestmentMinor: sql<string>`coalesce(sum(${investmentPlans.initialInvestmentMinor}::numeric), 0)::text`,
        additionalCostsMinor: sql<string>`coalesce(sum(${investmentPlans.additionalCostsMinor}::numeric), 0)::text`,
        expectedRevenueMinor: sql<string>`coalesce(sum(${investmentPlans.expectedRevenueMinor}::numeric), 0)::text`,
        expectedProfitMinor: sql<string>`coalesce(sum(${investmentPlans.expectedProfitMinor}::numeric), 0)::text`,
      }).from(investmentPlans).where(and(
        eq(investmentPlans.businessId, businessId), ...currencyFilter,
      )).groupBy(investmentPlans.currency).orderBy(investmentPlans.currency);
      const startDate = range.start.toISOString().slice(0, 10);
      const endBoundary = range.end;
      const hasTimeComponent = endBoundary.getUTCHours() !== 0 || endBoundary.getUTCMinutes() !== 0
        || endBoundary.getUTCSeconds() !== 0 || endBoundary.getUTCMilliseconds() !== 0;
      const endDateExclusive = hasTimeComponent
        ? new Date(Date.UTC(endBoundary.getUTCFullYear(), endBoundary.getUTCMonth(), endBoundary.getUTCDate() + 1)).toISOString().slice(0, 10)
        : endBoundary.toISOString().slice(0, 10);
      const actualRows = await tx.select({
        currency: investmentPlans.currency, recordCount: count(),
        salesMinor: sql<string>`coalesce(sum(${investmentDailyRecords.salesMinor}::numeric), 0)::text`,
        expensesMinor: sql<string>`coalesce(sum(${investmentDailyRecords.expensesMinor}::numeric), 0)::text`,
      }).from(investmentDailyRecords).innerJoin(investmentPlans, and(
        eq(investmentDailyRecords.planId, investmentPlans.id),
        eq(investmentDailyRecords.businessId, investmentPlans.businessId),
      )).where(and(
        eq(investmentDailyRecords.businessId, businessId), gte(investmentDailyRecords.recordDate, startDate),
        lt(investmentDailyRecords.recordDate, endDateExclusive),
        ...(input.currency && input.currency !== "ALL" ? [eq(investmentPlans.currency, input.currency)] : []),
      )).groupBy(investmentPlans.currency).orderBy(investmentPlans.currency);
      const actualCount = actualRows.reduce((total, row) => total + row.recordCount, 0);
      const planCount = planRows.reduce((total, row) => total + row.planCount, 0);
      payload = {
        schemaVersion: 1,
        metrics: { actualRecordCount: actualCount, currentPlanCount: planCount, currencyCount: new Set([...planRows, ...actualRows].map(row => row.currency)).size },
        tables: [
          { name: "Recorded investment actuals in selected period (not forecasts)", columns: ["Currency", "Daily records", "Recorded sales", "Recorded expenses", "Recorded net result (minor units)"], rows: actualRows.map(row => [row.currency, row.recordCount, row.salesMinor, row.expensesMinor, (BigInt(row.salesMinor) - BigInt(row.expensesMinor)).toString()]) },
          { name: "Current investment plan forecasts (not achieved actuals)", columns: ["Currency", "Plans", "Initial investment", "Additional costs", "Expected revenue", "Expected profit"], rows: planRows.map(row => [row.currency, row.planCount, row.initialInvestmentMinor, row.additionalCostsMinor, row.expectedRevenueMinor, row.expectedProfitMinor]) },
        ],
      };
      description = `${actualCount} recorded daily investment actuals in the selected period and ${planCount} current plans. Recorded sales/expenses are separate from forecasts; expected revenue and profit are not treated as achieved results.`;
    } else {
      sourceTables.push("activity_logs");
      const [totals] = await tx.select({ activityCount: count() }).from(activityLogs).where(and(
        eq(activityLogs.businessId, businessId), gte(activityLogs.createdAt, range.start), lt(activityLogs.createdAt, range.end),
      ));
      payload = {
        schemaVersion: 1, metrics: { activityCount: totals.activityCount },
        tables: [{ name: "Business activity summary", columns: ["Metric", "Count"], rows: [["Activity log entries", totals.activityCount]] }],
      };
      description = `${totals.activityCount} activity log entries in the selected period.`;
    }

    const sourceWatermarks: Record<string, string | null> = {
      captureTime: capturedAt.toISOString(), isolation: "REPEATABLE READ",
    };
    if (sourceTables.includes("transactions")) {
      const [watermark] = await tx.select({ value: max(transactions.createdAt) }).from(transactions).where(eq(transactions.businessId, businessId));
      sourceWatermarks.transactions = watermark.value?.toISOString() ?? null;
    }
    if (sourceTables.includes("inventory_products")) {
      const [watermark] = await tx.select({ value: max(inventoryProducts.updatedAt) }).from(inventoryProducts).where(eq(inventoryProducts.businessId, businessId));
      sourceWatermarks.inventory_products = watermark.value?.toISOString() ?? null;
      const [movementWatermark] = await tx.select({ value: max(inventoryMovements.createdAt) }).from(inventoryMovements).where(eq(inventoryMovements.businessId, businessId));
      sourceWatermarks.inventory_movements = movementWatermark.value?.toISOString() ?? null;
    }
    if (sourceTables.includes("daily_ledger_entries")) {
      const [watermark] = await tx.select({ value: max(dailyLedgerEntries.createdAt) }).from(dailyLedgerEntries).where(eq(dailyLedgerEntries.businessId, businessId));
      sourceWatermarks.daily_ledger_entries = watermark.value?.toISOString() ?? null;
    }
    if (sourceTables.includes("customers")) {
      const [watermark] = await tx.select({ value: max(customers.createdAt) }).from(customers).where(eq(customers.businessId, businessId));
      sourceWatermarks.customers = watermark.value?.toISOString() ?? null;
    }
    if (sourceTables.includes("savings_entries")) {
      const [watermark] = await tx.select({ value: max(savingsEntries.createdAt) }).from(savingsEntries).where(eq(savingsEntries.businessId, businessId));
      sourceWatermarks.savings_entries = timestampToIso(watermark.value);
      const [goalWatermark] = await tx.select({ value: max(savingsGoals.updatedAt) }).from(savingsGoals).where(eq(savingsGoals.businessId, businessId));
      sourceWatermarks.savings_goals = timestampToIso(goalWatermark.value);
    }
    if (sourceTables.includes("investment_plans")) {
      const [watermark] = await tx.select({ value: max(investmentPlans.updatedAt) }).from(investmentPlans).where(eq(investmentPlans.businessId, businessId));
      sourceWatermarks.investment_plans = timestampToIso(watermark.value);
      const [recordWatermark] = await tx.select({ value: max(investmentDailyRecords.createdAt) }).from(investmentDailyRecords).where(eq(investmentDailyRecords.businessId, businessId));
      sourceWatermarks.investment_daily_records = timestampToIso(recordWatermark.value);
    }
    if (sourceTables.includes("activity_logs")) {
      const [watermark] = await tx.select({ value: max(activityLogs.createdAt) }).from(activityLogs).where(eq(activityLogs.businessId, businessId));
      sourceWatermarks.activity_logs = watermark.value?.toISOString() ?? null;
    }

    const [report] = await tx.insert(reports).values({
      businessId, createdBy: input.actorUserId ?? null, filters,
      name: REPORT_LABELS[input.type] ?? "Report", description,
      type: input.type, status: "available", period: input.period,
      generatedAt: capturedAt, downloadUrl: null,
    }).returning();

    const sourceCoverage = {
      status: "complete", sourceTables, aggregateOnly: true,
      personalDataIncluded: false, suppressedSmallCells,
    };
    const hashInput = JSON.stringify({
      businessId, reportId: report.id, reportType: input.type, filters, timezone,
      methodVersion: METHOD_VERSION, sourceCoverage, sourceWatermarks, payload,
      generatedAt: capturedAt.toISOString(),
    });
    const contentHash = createHash("sha256").update(hashInput).digest("hex");
    await tx.insert(reportSnapshots).values({
      businessId, reportId: report.id, createdBy: input.actorUserId ?? null,
      reportType: input.type, filters, timezone, methodVersion: METHOD_VERSION,
      sourceCoverage, sourceWatermarks, payload, contentHash, createdAt: capturedAt,
    });
    return report;
  });
}
