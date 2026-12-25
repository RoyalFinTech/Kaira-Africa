import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, ClipboardCheck,
  Database, FileSpreadsheet, FileText, ShieldCheck, TrendingUp, Users,
} from "lucide-react";
import { useState } from "react";
import { useGetCustomerAnalytics, useGetRevenueAnalytics, useGetTransactionAnalytics } from "@workspace/api-client-react";
import { PageTransition } from "@/components/common/PageTransition";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequestJson } from "@/lib/api-client";
import { KairaLogo } from "@/components/common/KairaLogo";
import { formatCurrency } from "@/lib/utils";
import { StatisticalAnalysisPanel } from "@/components/data-intelligence/StatisticalAnalysisPanel";
import { FxConverterCard } from "@/components/data-intelligence/FxConverterCard";
import { FinancialReconciliationPanel } from "@/components/data-intelligence/FinancialReconciliationPanel";
import { FinancialPhaseFourControls } from "@/components/data-intelligence/FinancialPhaseFourControls";
import { InventoryMovementReconciliationPanel } from "@/components/data-intelligence/InventoryMovementReconciliationPanel";

type Period = "week" | "month" | "quarter" | "year";
type CurrencyRevenue = { currency: string; total: number };

const periods: { label: string; value: Period }[] = [
  { label: "7 days", value: "week" },
  { label: "30 days", value: "month" },
  { label: "90 days", value: "quarter" },
  { label: "12 months", value: "year" },
];

function ChangeLabel({ value }: { value?: number }) {
  if (value === undefined || !Number.isFinite(value)) {
    return <span className="text-xs text-muted-foreground">Comparison unavailable</span>;
  }
  const positive = value >= 0;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={"inline-flex items-center gap-1 text-xs font-medium " + (positive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
      <Icon className="h-3.5 w-3.5" />
      {Math.abs(value).toFixed(1)}% vs previous period
    </span>
  );
}

function MetricCard({
  title, value, description, icon: Icon, change, loading,
}: {
  title: string; value: string; description: string; icon: typeof TrendingUp;
  change?: number; loading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-4 w-4" /></span>
      </CardHeader>
      <CardContent>
        <div className="font-display text-2xl font-bold tabular-nums" aria-live="polite">
          {loading ? <span className="text-muted-foreground">Loading…</span> : value}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        {!loading && <div className="mt-3"><ChangeLabel value={change} /></div>}
      </CardContent>
    </Card>
  );
}

const destinations = [
  { title: "Business Analysis", description: "Review ledger, inventory, savings and investment signals in one mobile-friendly workspace.", href: "/business-analysis", icon: ClipboardCheck },
  { title: "Transactions", description: "Review recorded payments and transaction statuses.", href: "/transactions", icon: Activity },
  { title: "Daily Ledger", description: "Inspect sales, expenses, cash flow and balances.", href: "/daily-ledger", icon: ClipboardCheck },
  { title: "Customers & CRM", description: "Explore customer records and relationship activity.", href: "/crm", icon: Users },
  { title: "Inventory", description: "Review products, stock levels and movements.", href: "/inventory", icon: Database },
  { title: "Analytics", description: "Open the existing detailed charts and comparisons.", href: "/analytics", icon: BarChart3 },
  { title: "Reports", description: "Open available business reports and exports.", href: "/reports", icon: FileText },
];

export default function DataIntelligencePage() {
  const [period, setPeriod] = useState<Period>("month");
  const revenue = useGetRevenueAnalytics({ period });
  const customers = useGetCustomerAnalytics({ period });
  const transactions = useGetTransactionAnalytics({ period });
  const currencyRevenue = useQuery({
    queryKey: ["data-intelligence", "revenue-by-currency"],
    queryFn: () => apiRequestJson<CurrencyRevenue[]>("/analytics/revenue-by-currency"),
    staleTime: 60_000,
  });

  const loading = revenue.isLoading || customers.isLoading || transactions.isLoading;
  const hasError = revenue.isError || customers.isError || transactions.isError;
  const lastUpdated = Math.max(revenue.dataUpdatedAt, customers.dataUpdatedAt, transactions.dataUpdatedAt);

  return (
    <PageTransition>
      <main className="mx-auto w-full max-w-[1800px] space-y-6 xl:space-y-7">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-4 shadow-sm sm:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <KairaLogo width={190} className="h-auto max-h-14" />
            <span className="hidden h-10 w-px bg-border sm:block" />
            <div className="hidden sm:block"><p className="text-sm font-semibold text-foreground">Business Intelligence</p><p className="text-xs text-muted-foreground">Secure business performance workspace</p></div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Live business data</div>
        </header>
        <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-emerald-500/10 p-5 sm:p-7 xl:p-9">
          <div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
                <Database className="h-3.5 w-3.5 text-primary" /> BUSINESS DATA WORKSPACE
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Data Intelligence</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
                A central view of business performance, safe data preparation, statistical analysis and financial integrity. Audit and reconciliation now uses explicit reviewed links and preserves an immutable decision history.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Analytics reporting period">
              {periods.map((item) => (
                <Button key={item.value} size="sm" variant={period === item.value ? "default" : "outline"} onClick={() => setPeriod(item.value)}>
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {hasError && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            Some analytics data could not be loaded. Refresh the page or try again later. Other business records have not been changed.
          </div>
        )}

        <section aria-labelledby="performance-heading" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="performance-heading" className="text-lg font-semibold">Business performance</h2>
              <p className="text-sm text-muted-foreground">Live figures from the existing business-scoped analytics endpoints.</p>
            </div>
            {lastUpdated > 0 && <p className="text-xs text-muted-foreground">Updated {new Date(lastUpdated).toLocaleString()}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            <MetricCard title="Revenue (GMD)" value={formatCurrency(revenue.data?.total ?? 0, "GMD")} description="Completed GMD payment transactions in the selected period." change={revenue.data?.changePercent} loading={revenue.isLoading} icon={TrendingUp} />
            <MetricCard title="New customers" value={(customers.data?.total ?? 0).toLocaleString()} description="Customer records created in the selected period." change={customers.data?.changePercent} loading={customers.isLoading} icon={Users} />
            <MetricCard title="Transactions" value={(transactions.data?.total ?? 0).toLocaleString()} description="All transaction types recorded in the selected period." change={transactions.data?.changePercent} loading={transactions.isLoading} icon={Activity} />
          </div>
        </section>

        <section aria-labelledby="currency-chart-heading" className="grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
          <Card className="min-w-0">
            <CardHeader><CardTitle id="currency-chart-heading" className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> Revenue by currency</CardTitle><CardDescription>Visual comparison of completed payment totals. Each currency remains separate; no cross-currency conversion is assumed.</CardDescription></CardHeader>
            <CardContent>
              {currencyRevenue.isLoading ? <p className="py-5 text-sm text-muted-foreground">Loading revenue chart…</p> : currencyRevenue.isError ? <p className="rounded-lg bg-muted/60 p-4 text-sm text-muted-foreground">The currency chart is temporarily unavailable.</p> : currencyRevenue.data?.length ? (() => {
                const largest = Math.max(...currencyRevenue.data.map((item) => Math.max(0, item.total)), 0);
                return <div className="space-y-5" role="img" aria-label="Horizontal bar chart comparing completed payment totals by currency">
                  {currencyRevenue.data.map((item) => { const share = largest > 0 ? Math.max(0, item.total) / largest * 100 : 0; return <div key={item.currency} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold">{item.currency}</span><span className="font-semibold tabular-nums">{formatCurrency(item.total, item.currency)}</span></div>
                    <div className="h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-500 transition-all" style={{ width: `${share}%` }} /></div>
                  </div>; })}
                  <p className="text-xs text-muted-foreground">Bars are scaled to the largest listed currency total for visual comparison only.</p>
                </div>;
              })() : <p className="py-5 text-center text-sm text-muted-foreground">No completed payment transactions are available yet.</p>}
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /> Period overview</CardTitle><CardDescription>Changes compared with the previous selected period.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              {[{ label: "Revenue", value: revenue.data?.changePercent }, { label: "New customers", value: customers.data?.changePercent }, { label: "Transactions", value: transactions.data?.changePercent }].map((item) => <div key={item.label} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span className="text-sm text-muted-foreground">{item.label}</span><ChangeLabel value={item.value} /></div>)}
              <p className="text-xs leading-5 text-muted-foreground">These are period-over-period changes returned by Kaira Africa’s analytics services, not forecast values.</p>
            </CardContent>
          </Card>
        </section>
        <StatisticalAnalysisPanel />
        <FinancialReconciliationPanel />
        <InventoryMovementReconciliationPanel />
        <FinancialPhaseFourControls />
        <FxConverterCard />
        <section className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-primary" /> Completed payments by currency</CardTitle>
              <CardDescription>Lifetime completed payment totals, shown separately by currency. Values are never added across currencies.</CardDescription>
            </CardHeader>
            <CardContent>
              {currencyRevenue.isLoading ? (
                <p className="py-5 text-sm text-muted-foreground">Loading currency totals…</p>
              ) : currencyRevenue.isError ? (
                <div className="rounded-lg bg-muted/60 p-4 text-sm text-muted-foreground">Currency breakdown is temporarily unavailable.</div>
              ) : currencyRevenue.data?.length ? (
                <div className="space-y-3">
                  {currencyRevenue.data.map((item) => (
                    <div key={item.currency} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <span className="text-sm font-medium">{item.currency}</span>
                      <span className="text-right font-semibold tabular-nums">{formatCurrency(item.total, item.currency)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-5 text-center text-sm text-muted-foreground">No completed payment transactions are available yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> Analysis boundaries</CardTitle>
              <CardDescription>What is available in this workspace and what comes next.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-lg bg-emerald-500/10 p-3">
                <p className="font-medium text-foreground">Available now</p>
                <p className="mt-1 text-muted-foreground">Business intelligence, safe staged imports and Advanced Statistical Analysis. Phase 4: read-only integrity checks, duplicate-candidate review, explicit transaction-to-ledger links, reconciliation status and immutable audit events.</p>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <p className="font-medium text-foreground">Current phase · Phase 5</p>
                <p className="mt-1 text-muted-foreground">Reporting and intelligence: polished PDF/Excel reporting, interactive management charts and carefully qualified AI-assisted explanations and business recommendations.</p>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">Business metrics and forecasts are read-only. Owner/admin review controls record explicit source links and audit decisions; they do not change ledger amounts or stock quantities. This workspace does not certify accounts or replace an independent audit.</p>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Business data sources</h2>
            <p className="text-sm text-muted-foreground">Open the existing Kaira modules to review their underlying records. Phase 4 reconciliation only marks records matched when an authorized reviewer creates an explicit link.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {destinations.map((item) => (
              <Link key={item.href} href={item.href}>
                <a className="group flex h-full items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="rounded-lg bg-primary/10 p-2 text-primary"><item.icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 font-medium text-foreground">{item.title}<span aria-hidden="true" className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span></span>
                    <span className="mt-1 block text-sm leading-5 text-muted-foreground">{item.description}</span>
                  </span>
                </a>
              </Link>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <div>
            <p className="text-sm font-medium">Need the existing detailed charts?</p>
            <p className="text-xs text-muted-foreground">The current Analytics and Reports pages remain available.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/analytics"><Button variant="outline" size="sm">Open analytics</Button></Link>
            <Link href="/reports"><Button variant="outline" size="sm">Open reports</Button></Link>
          </div>
        </div>
      </main>
    </PageTransition>
  );
}
