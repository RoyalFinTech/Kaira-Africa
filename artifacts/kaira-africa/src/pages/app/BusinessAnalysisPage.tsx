import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Activity, AlertTriangle, ArrowRight, BarChart3, Boxes, TrendingUp, CheckCircle2, ClipboardCheck, RefreshCw, ShieldCheck, Wallet, Users } from "lucide-react";
import { PageTransition } from "@/components/common/PageTransition";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiRequestJson } from "@/lib/api-client";
import { formatCurrency } from "@/lib/utils";

type LedgerSummary = {
  sales: number; expenses: number; outstandingDebt: number;
  debtPayments: number; otherIncome: number; salesLessExpenses: number; totalRecords: number;
};
type LedgerResponse = { startDate: string; endDate: string; currency: string; summary: LedgerSummary };
type CashFlowCurrency = {
  currency: string;
  actual: { cashInflows: number; cashOutflows: number; netCashFlow: number; inflowRecords: number; outflowRecords: number; daysWithCashActivity: number };
  receivables: { outstanding: number; overdue: number; records: number; overdueRecords: number };
  forecast: { status: "baseline" | "insufficient_data"; days: number; cashInflows: number | null; cashOutflows: number | null; netCashFlow: number | null };
};
type CashFlowResponse = { period: { startDate: string; endDate: string; calendarDays: number }; currencies: CashFlowCurrency[] };
type InventoryProduct = { id: string; name: string; quantity: number; reorderLevel: number; currency: string; unitCost: number; salePrice: number };
type SavingsOverview = {
  goals: Array<{ id: string; name: string; currency: string; targetAmount: number; savedAmount: number; progressPercent: number; status: string }>;
  totals: Array<{ currency: string; deposits: number; withdrawals: number; balance: number }>;
};
type InvestmentPlan = {
  id: string; name: string; currency: string; expectedRevenue: number; expectedProfit: number;
  actualSales: number; actualExpenses: number; actualNet: number; daysRecorded: number; status: string;
};
type InvestmentResponse = { plans: InvestmentPlan[] };
type RetentionResponse = {
  period: { startDate: string; endDate: string; timezone: string };
  metrics: { totalCustomers: number; customersWithCompletedPayments: number; customersWithPaymentInPeriod: number; newPayingCustomers: number; returningCustomers: number; repeatPurchaseCustomers: number; inactivePayingCustomers: number; customersWithoutCompletedPayments: number };
  transactionCoverage: { completedPaymentTransactions: number; linkedPaymentTransactions: number; unlinkedPaymentTransactions: number; linkedCoveragePercent: number | null };
  inactivityDefinition: { inactiveDays: number; description: string };
  methodology: { limitations: string[] };
};

const ranges = [{ label: "7 days", days: 7 }, { label: "30 days", days: 30 }, { label: "90 days", days: 90 }];
// Keep this ordered list aligned with the API's SUPPORTED_CURRENCY_CODES registry.
// African currencies first, followed by major international currencies.
const currencies = ["GMD", "NGN", "SLE", "GHS", "XOF", "XAF", "ZMW", "KES", "UGX", "TZS", "RWF", "BIF", "ETB", "MZN", "ZAR", "BWP", "NAD", "LSL", "SZL", "MWK", "AOA", "CDF", "DZD", "EGP", "MAD", "TND", "LYD", "GNF", "LRD", "MRU", "MGA", "MUR", "SCR", "SOS", "SSP", "SDG", "STN", "CVE", "DJF", "KMF", "ERN", "USD", "EUR", "GBP", "CAD", "AUD", "CHF", "JPY", "CNY", "AED", "SAR", "INR", "BRL", "TRY", "NZD", "SGD", "HKD", "BHD", "IQD", "JOD", "KWD", "OMR", "ZWG"] as const;
const currencyDisplayNames = new Intl.DisplayNames(["en"], { type: "currency" });
function currencyOptionLabel(code: string): string {
  return code + " — " + (currencyDisplayNames.of(code) ?? code);
}

function dateOnly(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}
function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof Activity }) {
  return <Card><CardContent className="flex min-w-0 items-start gap-3 p-4 sm:p-5"><span className="rounded-xl bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></span><div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 break-words text-xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p></div></CardContent></Card>;
}
function SourceStatus({ title, loading, error, count, href }: { title: string; loading: boolean; error: boolean; count: string; href: string }) {
  return <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-card p-3"><div className="flex min-w-0 items-center gap-2"><span className={error ? "text-amber-600" : "text-emerald-600"}>{error ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}</span><div className="min-w-0"><p className="truncate text-sm font-medium">{title}</p><p className="text-xs text-muted-foreground">{loading ? "Loading source…" : error ? "Could not load this source" : count}</p></div></div><Link href={href}><a className="shrink-0 text-xs font-medium text-primary hover:underline">Open <span aria-hidden="true">↗</span></a></Link></div>;
}

export default function BusinessAnalysisPage() {
  const [days, setDays] = useState(30);
  const [currency, setCurrency] = useState("GMD");
  const endDate = dateOnly(new Date());
  const startDate = dateOnly(new Date(Date.now() - (days - 1) * 86400000));
  const ledger = useQuery({
    queryKey: ["business-analysis", "ledger", startDate, endDate, currency],
    queryFn: () => apiRequestJson<LedgerResponse>("/daily-ledger?startDate=" + startDate + "&endDate=" + endDate + "&currency=" + currency + "&pageSize=1"),
    staleTime: 60_000,
  });
  const cashFlow = useQuery({
    queryKey: ["business-analysis", "cash-flow", startDate, endDate],
    queryFn: () => apiRequestJson<CashFlowResponse>("/daily-ledger/cash-flow?startDate=" + startDate + "&endDate=" + endDate + "&forecastDays=30"),
    staleTime: 60_000,
  });
  const inventory = useQuery({
    queryKey: ["business-analysis", "inventory"],
    queryFn: () => apiRequestJson<InventoryProduct[]>("/inventory/products"),
    staleTime: 60_000,
  });
  const savings = useQuery({
    queryKey: ["business-analysis", "savings"],
    queryFn: () => apiRequestJson<SavingsOverview>("/savings/overview"),
    staleTime: 60_000,
  });
  const investments = useQuery({
    queryKey: ["business-analysis", "investments"],
    queryFn: () => apiRequestJson<InvestmentResponse>("/investment-plans"),
    staleTime: 60_000,
  });
  const crmRetention = useQuery({
    queryKey: ["business-analysis", "crm-retention", startDate, endDate],
    queryFn: () => apiRequestJson<RetentionResponse>("/crm/retention?startDate=" + startDate + "&endDate=" + endDate),
    staleTime: 60_000,
  });

  const products = inventory.data ?? [];
  const lowStock = products.filter((item) => item.quantity <= item.reorderLevel);
  const savingsTotals = savings.data?.totals ?? [];
  const plans = investments.data?.plans ?? [];
  const retention = crmRetention.data;
  const ledgerSummary = ledger.data?.summary;
  const cashFlowSummary = cashFlow.data?.currencies.find((item) => item.currency === currency);
  const sourceErrors = [ledger.isError, inventory.isError, savings.isError, investments.isError, crmRetention.isError].filter(Boolean).length;
  const sourceReady = [ledger.isSuccess, inventory.isSuccess, savings.isSuccess, investments.isSuccess, crmRetention.isSuccess].filter(Boolean).length;
  const findings = useMemo(() => {
    const items: Array<{ title: string; detail: string; severity: "attention" | "info" }> = [];
    if (ledgerSummary) {
      if (ledgerSummary.expenses > ledgerSummary.sales) items.push({ title: "Ledger expenses exceed recorded sales", detail: "For " + currency + ", expenses are higher than sales in the selected period. Review other income, timing and source entries before interpreting the difference.", severity: "attention" });
      else if (ledgerSummary.sales > 0) items.push({ title: "Recorded ledger sales exceed expenses", detail: "This is a sales-minus-expenses indicator, not a complete profit calculation. Check stock costs, payroll, fees and other obligations.", severity: "info" });
      if (ledgerSummary.outstandingDebt > 0) items.push({ title: "Outstanding debt is recorded", detail: formatCurrency(ledgerSummary.outstandingDebt, currency) + " is shown as unpaid debt in the ledger. Review due dates and follow-ups.", severity: "attention" });
    }
    if (inventory.isSuccess && lowStock.length > 0) items.push({ title: "Some products are at or below reorder level", detail: lowStock.length + " of " + products.length + " listed products need a stock review. Confirm the physical count before reordering.", severity: "attention" });
    if (retention?.metrics.inactivePayingCustomers) items.push({ title: "Previously paying customers may need follow-up", detail: retention.metrics.inactivePayingCustomers + " customers have no completed payment within the configured inactivity window. This is a follow-up signal, not churn.", severity: "attention" });
    if (retention?.transactionCoverage.unlinkedPaymentTransactions) items.push({ title: "Some completed payments are not linked to CRM customers", detail: retention.transactionCoverage.unlinkedPaymentTransactions + " completed payment transactions are excluded from customer cohorts. Improve customer links before relying on retention rates.", severity: "attention" });
    if (savings.isSuccess && savings.data?.goals.some((goal) => goal.status === "active" && goal.progressPercent < 25)) items.push({ title: "An active savings goal has made limited progress", detail: "Review the goal's schedule and recent deposits. Progress is based on user-recorded savings entries, not independently verified wallet or bank balances.", severity: "info" });
    if (investments.isSuccess && plans.some((plan) => plan.daysRecorded > 0 && plan.actualNet < 0)) items.push({ title: "An investment plan has negative recorded actual net", detail: "At least one plan's recorded sales less expenses is negative. Compare its daily records with the original plan; expected profit is not actual profit.", severity: "attention" });
    if (items.length === 0 && sourceReady === 5) items.push({ title: "No rule-based attention flags from the loaded sources", detail: "This does not certify that the business is healthy or that records are complete. Review source coverage and supporting documents.", severity: "info" });
    return items;
  }, [ledgerSummary, currency, inventory.isSuccess, lowStock.length, products.length, savings.isSuccess, savings.data, investments.isSuccess, plans, crmRetention.data, sourceReady]);

  const refreshAll = async () => {
    await Promise.all([ledger.refetch(), cashFlow.refetch(), inventory.refetch(), savings.refetch(), investments.refetch(), crmRetention.refetch()]);
  };

  return <PageTransition><main className="mx-auto w-full max-w-7xl space-y-5 p-3 sm:space-y-6 sm:p-6 lg:p-8">
    <header className="rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-emerald-500/10 p-4 sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-3xl"><Badge variant="outline" className="mb-3">BUSINESS MANAGEMENT · READ-ONLY REVIEW</Badge><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Business Analysis Centre</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Understand day-to-day performance across your ledger, stock, savings and investment plans. This is a practical business review, separate from the statistical calculator.</p></div>
        <Button type="button" variant="outline" onClick={() => void refreshAll()} disabled={ledger.isFetching || inventory.isFetching || savings.isFetching || investments.isFetching || crmRetention.isFetching}><RefreshCw className="mr-2 h-4 w-4" />Refresh sources</Button>
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex flex-wrap gap-2" aria-label="Analysis period">{ranges.map((range) => <Button key={range.days} size="sm" variant={days === range.days ? "default" : "outline"} onClick={() => setDays(range.days)}>{range.label}</Button>)}</div><label className="flex items-center gap-2 text-sm">Ledger currency<select className="h-9 rounded-md border bg-background px-2" value={currency} onChange={(event) => setCurrency(event.target.value)}>{currencies.map((code) => <option key={code} value={code}>{currencyOptionLabel(code)}</option>)}</select></label></div>
      <p className="mt-3 text-xs text-muted-foreground">Period: {startDate} to {endDate}. Ledger figures below use {currency}; other modules retain their own recorded currencies.</p>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ledger performance indicators">
      <Metric label="Ledger sales" value={ledger.isLoading ? "Loading…" : formatCurrency(ledgerSummary?.sales ?? 0, currency)} note="Sales recorded in Daily Ledger for this period." icon={Activity} />
      <Metric label="Ledger expenses" value={ledger.isLoading ? "Loading…" : formatCurrency(ledgerSummary?.expenses ?? 0, currency)} note="Expenses recorded in the same currency and period." icon={BarChart3} />
      <Metric label="Sales less expenses" value={ledger.isLoading ? "Loading…" : formatCurrency(ledgerSummary?.salesLessExpenses ?? 0, currency)} note="A simple ledger indicator, not net profit." icon={TrendingUp} />
      <Metric label="Outstanding debt" value={ledger.isLoading ? "Loading…" : formatCurrency(ledgerSummary?.outstandingDebt ?? 0, currency)} note="Unpaid ledger debt across recorded history." icon={Wallet} />
    </section>

    <section aria-label="Cash flow analysis" className="space-y-3">
      <div><h2 className="text-lg font-semibold">Cash-flow actuals and baseline</h2><p className="mt-1 text-sm text-muted-foreground">Recorded cash movements for {currency}, with unpaid debt kept separate from cash received.</p></div>
      {cashFlow.isLoading ? <Card><CardContent className="p-4 text-sm text-muted-foreground">Loading cash-flow records…</CardContent></Card> : cashFlow.isError ? <Card><CardContent className="p-4 text-sm text-destructive" role="alert">Cash-flow analysis could not be loaded. Daily Ledger figures above remain available.</CardContent></Card> : cashFlowSummary ? <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="Actual cash inflows" value={formatCurrency(cashFlowSummary.actual.cashInflows, currency)} note="Sales, received debt payments and other recorded income." icon={TrendingUp} />
          <Metric label="Actual cash outflows" value={formatCurrency(cashFlowSummary.actual.cashOutflows, currency)} note="Recorded Daily Ledger expenses." icon={Wallet} />
          <Metric label="Actual net cash flow" value={formatCurrency(cashFlowSummary.actual.netCashFlow, currency)} note="Recorded inflows less recorded outflows; not profit or closing cash balance." icon={Activity} />
          <Metric label="Outstanding receivables" value={formatCurrency(cashFlowSummary.receivables.outstanding, currency)} note={cashFlowSummary.receivables.overdueRecords + " overdue records · excluded from cash received."} icon={ClipboardCheck} />
          <Metric label="30-day baseline net flow" value={cashFlowSummary.forecast.netCashFlow === null ? "Not enough data" : formatCurrency(cashFlowSummary.forecast.netCashFlow, currency)} note={cashFlowSummary.forecast.status === "baseline" ? "Straight-line projection, not a cash-balance forecast." : "Needs at least three activity dates and seven calendar days."} icon={BarChart3} />
        </div>
        <p className="rounded-xl border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">Historical window: {startDate} to {endDate} ({cashFlow.data?.period.calendarDays ?? days} calendar days). Forecast method: average daily recorded inflows/outflows × 30 days. It excludes future obligations, receivable collections, unrecorded activity and seasonal changes. It uses Daily Ledger only; no separate Transactions totals are added. Each currency is calculated independently.</p>
      </> : <Card><CardContent className="p-4 text-sm text-muted-foreground">No cash-flow or receivable records are available for {currency} in this business yet.</CardContent></Card>}
    </section>

    <section aria-label="CRM retention analysis" className="space-y-3">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5 text-primary" />Customer retention review</h2><p className="mt-1 text-sm text-muted-foreground">Full-history CRM cohorts based on completed payment transactions. Counts follow the selected UTC period.</p></div>
      {retention ? <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric label="New paying customers" value={String(retention.metrics.newPayingCustomers)} note="First completed payment falls within this period." icon={Users} />
        <Metric label="Returning customers" value={String(retention.metrics.returningCustomers)} note="Paid in this period and had paid before it." icon={TrendingUp} />
        <Metric label="Repeat purchasers" value={String(retention.metrics.repeatPurchaseCustomers)} note="At least two completed payments in this period." icon={Activity} />
        <Metric label="Inactive paying customers" value={String(retention.metrics.inactivePayingCustomers)} note={retention.inactivityDefinition.inactiveDays + "-day follow-up signal; not churn."} icon={AlertTriangle} />
        <Metric label="Customer link coverage" value={retention.transactionCoverage.linkedCoveragePercent === null ? "—" : retention.transactionCoverage.linkedCoveragePercent + "%"} note={retention.transactionCoverage.linkedPaymentTransactions + " of " + retention.transactionCoverage.completedPaymentTransactions + " completed payments linked."} icon={ShieldCheck} />
      </div><div className="rounded-xl border bg-card p-3 text-xs leading-5 text-muted-foreground">Full customer history: {retention.metrics.totalCustomers} CRM customers · {retention.metrics.customersWithCompletedPayments} with completed payments · {retention.metrics.customersWithoutCompletedPayments} without completed payments · {retention.transactionCoverage.unlinkedPaymentTransactions} unlinked payment records excluded from customer cohorts. {retention.methodology.limitations.join(" ")}</div></> : crmRetention.isLoading ? <Card><CardContent className="p-4 text-sm text-muted-foreground">Loading full-history CRM retention data…</CardContent></Card> : <Card><CardContent className="p-4 text-sm text-destructive" role="alert">{crmRetention.isError ? "CRM retention could not be loaded. Other business analysis sections remain available; refresh or open CRM to investigate." : "CRM retention data is not available yet."}</CardContent></Card>}
    </section>

    <section className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" />Business findings to review</CardTitle><CardDescription>Simple transparent rules based on the records loaded below; not AI diagnoses or fraud determinations.</CardDescription></CardHeader><CardContent className="space-y-3">
        {sourceErrors > 0 && <div role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">Some sources did not load. Findings are incomplete until those sources are available.</div>}
        {findings.length ? findings.map((item, index) => <div key={item.title + index} className="rounded-lg border p-3"><div className="flex items-start gap-2"><span className={item.severity === "attention" ? "mt-0.5 text-amber-600" : "mt-0.5 text-sky-600"}>{item.severity === "attention" ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}</span><div><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-sm leading-5 text-muted-foreground">{item.detail}</p></div></div></div>) : <p className="text-sm text-muted-foreground">Loading business records to prepare review findings…</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Boxes className="h-5 w-5 text-primary" />Cross-module source coverage</CardTitle><CardDescription>Each source is fetched independently. A successful load does not mean records are reconciled with another module.</CardDescription></CardHeader><CardContent className="space-y-2">
        <SourceStatus title="Daily Ledger" loading={ledger.isLoading} error={ledger.isError} count={(ledgerSummary?.totalRecords ?? 0) + " entries in selected period"} href="/daily-ledger" />
        <SourceStatus title="Inventory" loading={inventory.isLoading} error={inventory.isError} count={products.length + " products loaded · " + lowStock.length + " at/below reorder level"} href="/inventory" />
        <SourceStatus title="Savings Tracker" loading={savings.isLoading} error={savings.isError} count={(savings.data?.goals.length ?? 0) + " goals · " + savingsTotals.length + " currency balances"} href="/savings" />
        <SourceStatus title="Investment Planner" loading={investments.isLoading} error={investments.isError} count={plans.length + " plans loaded"} href="/investments" />
        <SourceStatus title="CRM Retention" loading={crmRetention.isLoading} error={crmRetention.isError} count={retention ? retention.metrics.totalCustomers + " customers · " + (retention.transactionCoverage.linkedCoveragePercent === null ? "no completed payments" : retention.transactionCoverage.linkedCoveragePercent + "% payment links") : "No CRM data"} href="/crm" />
        <div className="rounded-lg bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">{sourceReady} of 5 sources loaded successfully. The page reads current module APIs when opened/refreshed; it does not run a background sync or automatically reconcile transactions.</div>
      </CardContent></Card>
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Inventory attention</CardTitle><CardDescription>Products whose current quantity is at or below their reorder threshold.</CardDescription></CardHeader><CardContent>{inventory.isLoading ? <p className="text-sm text-muted-foreground">Loading products…</p> : inventory.isError ? <p role="alert" className="text-sm text-destructive">Inventory could not be loaded. Open Inventory to retry.</p> : lowStock.length ? <div className="space-y-2">{lowStock.slice(0, 8).map((product) => <div key={product.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span className="min-w-0 truncate text-sm font-medium">{product.name}</span><span className="shrink-0 text-right text-xs text-muted-foreground">{product.quantity} / {product.reorderLevel} {product.quantity <= product.reorderLevel ? "· Review" : ""}</span></div>)}</div> : <p className="text-sm text-muted-foreground">No products are currently at or below their reorder level in the loaded inventory list.</p>}<Link href="/inventory"><a className="mt-4 inline-flex items-center text-sm font-medium text-primary">Review inventory <ArrowRight className="ml-1 h-4 w-4" /></a></Link></CardContent></Card>
      <Card><CardHeader><CardTitle>Savings and investment overview</CardTitle><CardDescription>Recorded balances and actuals remain separate from forecasts.</CardDescription></CardHeader><CardContent className="space-y-3">
        {savings.isLoading ? <p className="text-sm text-muted-foreground">Loading savings…</p> : savings.isError ? <p role="alert" className="text-sm text-destructive">Savings could not be loaded.</p> : savingsTotals.length ? savingsTotals.map((total) => <div key={total.currency} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span className="text-sm">Savings balance · {total.currency}</span><strong className="text-sm tabular-nums">{formatCurrency(total.balance, total.currency)}</strong></div>) : <p className="text-sm text-muted-foreground">No savings entries have been recorded yet.</p>}
        <div className="border-t pt-3">{investments.isLoading ? <p className="text-sm text-muted-foreground">Loading investment plans…</p> : investments.isError ? <p role="alert" className="text-sm text-destructive">Investment plans could not be loaded.</p> : plans.length ? plans.slice(0, 5).map((plan) => <div key={plan.id} className="mb-2 rounded-lg border p-3"><div className="flex justify-between gap-3"><span className="min-w-0 truncate text-sm font-medium">{plan.name}</span><Badge variant="outline">{plan.currency}</Badge></div><p className="mt-1 text-xs text-muted-foreground">Actual net: {formatCurrency(plan.actualNet, plan.currency)} · Expected profit: {formatCurrency(plan.expectedProfit, plan.currency)}</p><p className="text-xs text-muted-foreground">{plan.daysRecorded} daily records · actuals are not forecasts</p></div>) : <p className="text-sm text-muted-foreground">No investment plans have been created yet.</p>}</div>
      </CardContent></Card>
    </section>

    <section className="rounded-2xl border p-4 sm:p-5"><h2 className="font-semibold">Audit and statistical tools</h2><p className="mt-1 text-sm leading-5 text-muted-foreground">Use the separate Data Intelligence workspace for statistical calculations, controlled data preparation and owner/admin reconciliation review. The business analysis findings above do not alter records or certify accounts.</p><div className="mt-3 flex flex-wrap gap-2"><Link href="/data-intelligence"><Button variant="outline" size="sm">Open Data Intelligence</Button></Link><Link href="/statistical-analysis"><Button variant="outline" size="sm">Statistical Analysis</Button></Link><Link href="/reports"><Button variant="outline" size="sm">Business Reports</Button></Link></div></section>
  </main></PageTransition>;
}
