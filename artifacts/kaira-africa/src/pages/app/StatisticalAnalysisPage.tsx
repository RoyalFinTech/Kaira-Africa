import { Link } from "wouter";
import { ArrowLeft, Sigma } from "lucide-react";
import { PageTransition } from "@/components/common/PageTransition";
import { StatisticalAnalysisPanel } from "@/components/data-intelligence/StatisticalAnalysisPanel";
import { Button } from "@/components/ui/button";

export default function StatisticalAnalysisPage() {
  return (
    <PageTransition>
      <main className="mx-auto w-full max-w-[1800px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-4 shadow-sm sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-3 text-primary"><Sigma className="h-7 w-7" /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Kaira Africa · Data & Finance</p>
              <h1 className="text-2xl font-bold tracking-tight">Statistical Analysis</h1>
              <p className="text-sm text-muted-foreground">Advanced business statistics, trends, diagnostics and forecasts.</p>
            </div>
          </div>
          <Link href="/data-intelligence"><Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" />Data Intelligence</Button></Link>
        </header>
        <StatisticalAnalysisPanel />
      </main>
    </PageTransition>
  );
}
