import { Link } from "wouter";
import { ArrowLeftRight, CalendarClock, ShieldCheck, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KairaLogo } from "@/components/common/KairaLogo";
import { PageTransition } from "@/components/common/PageTransition";
import { FxConverterCard } from "@/components/data-intelligence/FxConverterCard";

export default function CurrencyExchangePage() {
  return (
    <PageTransition>
      <main className="mx-auto w-full max-w-5xl space-y-6">
        <header className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex flex-col gap-5 bg-gradient-to-br from-[#0D3B2A] via-[#14543B] to-[#0D3B2A] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="min-w-0 space-y-3">
              <div className="inline-flex rounded-xl bg-white px-3 py-2 shadow-sm"><KairaLogo width={170} className="h-auto max-h-11 w-auto" /></div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">KAIRA AFRICA · FINANCIAL TOOLS</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Currency Exchange</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/85 sm:text-base">Convert between African and international currencies using dated reference exchange rates, with transparent rate information.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium"><ArrowLeftRight className="h-5 w-5 text-amber-300" /> FX calculator</div>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
            <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3"><TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Africa-first currencies</p><p className="mt-1 text-xs leading-5 text-muted-foreground">GMD, NGN, SLE, XOF, XAF, ZMW and more.</p></div></div>
            <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3"><CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Dated rates</p><p className="mt-1 text-xs leading-5 text-muted-foreground">View current reference rates or request a historical date.</p></div></div>
            <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Read-only conversion</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Conversions never alter your original Kaira records.</p></div></div>
          </div>
        </header>

        <FxConverterCard />

        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardHeader className="pb-2"><CardTitle className="text-base">Important rate information</CardTitle><CardDescription>Use this calculator as a planning and reference tool.</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
            <p>Rates are indicative mid-market reference values. They are not guaranteed bank, money-transfer, card-network or settlement quotes. Confirm the final rate and any fees with your financial provider before making a payment.</p>
            <p>Rates are fetched and cached by Kaira Africa’s backend. If the provider is unavailable, an eligible cached rate is clearly marked as stale; if a safe rate is unavailable, Kaira will not calculate a conversion.</p>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">A Royal FinTech Company product · Kaira Africa</p>
          <Link href="/calculator"><Button variant="outline">Back to Smart Calculator</Button></Link>
        </div>
      </main>
    </PageTransition>
  );
}
