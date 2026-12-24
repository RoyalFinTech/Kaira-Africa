import { motion } from 'framer-motion';
import {
  FileText, TrendingUp, Users, Activity, Download, RefreshCw,
  CheckCircle2, Clock, AlertCircle, BarChart3
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageTransition } from '@/components/common/PageTransition';
import { useQueryClient } from '@tanstack/react-query';
import {
  useListReports,
  useGenerateReport,
  getListReportsQueryKey,
} from '@workspace/api-client-react';
import { formatDate } from '@/lib/utils';
import { apiRequestBlob } from '@/lib/api-client';

const reportDefs = [
  {
    type: 'revenue' as const,
    name: 'Revenue Report',
    description: 'GMD revenue total and period-over-period change for the selected period.',
    icon: TrendingUp,
    color: 'text-green-600',
    bg: 'bg-green-50 dark:bg-green-950/20',
  },
  {
    type: 'transaction' as const,
    name: 'Transaction Summary',
    description: 'Transaction count and total volume for the selected period. This summary does not include transaction-level rows or reconciliation results.',
    icon: BarChart3,
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-950/20',
  },
  {
    type: 'customer' as const,
    name: 'Customer Acquisition Summary',
    description: 'New customer count and period-over-period acquisition change. Lifetime value and retention metrics are not included.',
    icon: Users,
    color: 'text-purple-600',
    bg: 'bg-purple-50 dark:bg-purple-950/20',
  },
  {
    type: 'activity' as const,
    name: 'Activity Summary',
    description: 'Count of activity log entries recorded for this business. This is not a complete immutable audit export.',
    icon: Activity,
    color: 'text-amber-600',
    bg: 'bg-amber-50 dark:bg-amber-950/20',
  },
];

export default function ReportsPage() {
  const { data: reports = [], isLoading } = useListReports();
  const queryClient = useQueryClient();

  const generateReport = useGenerateReport({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
      },
    },
  });

  const getReport = (type: string) =>
    // Most recently generated report of this type — reports.length
    // grows with every generation, so the latest is whichever comes
    // first from the backend's desc-by-createdAt ordering.
    reports.find((r) => r.type === type);

  const handleGenerate = (type: typeof reportDefs[number]['type']) => {
    generateReport.mutate({ data: { type, period: 'month' } });
  };

  const handleExport = async (report: (typeof reports)[number], format: 'pdf' | 'xlsx') => {
    const today = new Date().toISOString().slice(0, 10);
    const start = new Date();
    start.setUTCDate(1);
    const startDate = start.toISOString().slice(0, 10);
    const body = {
      title: report.name,
      generatedAt: report.generatedAt || new Date().toISOString(),
      filters: { startDate, endDate: today, timezone: 'Africa/Banjul', currency: 'ALL' },
      summary: [report.description, 'Report type: ' + report.type, 'Period: ' + (report.period || 'not specified'), 'Status: ' + report.status],
      tables: [{ name: 'Report details', columns: ['Field', 'Value'], rows: [['Report name', report.name], ['Report type', report.type], ['Period', report.period || 'not specified'], ['Generated at', report.generatedAt || 'not available'], ['Description', report.description]] }],
      charts: [],
      recommendations: ['Use the Data Intelligence workspace for the full statistical, demographic and chart-rich analysis report.']
    };
    try {
      const blob = await apiRequestBlob('/reports/export/' + format, body);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'kaira-africa-' + report.type + '-report.' + format;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Report export failed', error);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-primary/10 via-background to-sky-500/10 p-5 sm:p-6">
          <div className="absolute -right-6 -top-10 h-36 w-36 rounded-full bg-sky-500/10 blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><FileText className="h-7 w-7" /></div><div><h1 className="font-display mb-1 text-3xl font-bold text-foreground">Reports</h1><p className="text-sm text-muted-foreground">Generate period-based business summaries. Downloads from this page contain summary metadata, not full source-record exports.</p></div></div>
        </div>

        {/* Report cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reportDefs.map((def, i) => {
            const report = getReport(def.type);
            const isGenerating = generateReport.isPending && generateReport.variables?.data.type === def.type;
            const isDone = report?.status === 'available';

            return (
              <motion.div
                key={def.type}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <Card className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${def.bg} flex-shrink-0`}>
                        <def.icon className={`h-5 w-5 ${def.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-foreground text-sm">{def.name}</h3>
                          {isDone && !isGenerating && (
                            <Badge variant="outline" className="text-xs text-green-700 border-green-200 bg-green-50">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Ready
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                          {def.description}
                        </p>

                        {report?.description && (
                          <p className="text-xs text-foreground/80 bg-muted/50 rounded-lg px-3 py-2 mb-3">
                            {report.description}
                          </p>
                        )}

                        {/* Last generated */}
                        <p className="text-xs text-muted-foreground/60 mb-4">
                          {report?.generatedAt
                            ? `Last generated: ${formatDate(new Date(report.generatedAt), 'MMM dd, yyyy HH:mm')}`
                            : 'Not yet generated'}
                        </p>

                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant={isDone ? 'outline' : 'default'}
                            onClick={() => handleGenerate(def.type)}
                            disabled={isGenerating}
                            className="gap-2 text-xs"
                          >
                            {isGenerating ? (
                              <>
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                Generating…
                              </>
                            ) : (
                              <>
                                <RefreshCw className="h-3.5 w-3.5" />
                                {isDone ? 'Regenerate' : 'Generate'}
                              </>
                            )}
                          </Button>

                          <Button size="sm" variant="outline" disabled={!report || isGenerating} onClick={() => report && void handleExport(report, 'pdf')} className="gap-2 text-xs">
                            <Download className="h-3.5 w-3.5" /> PDF
                          </Button>
                          <Button size="sm" variant="outline" disabled={!report || isGenerating} onClick={() => report && void handleExport(report, 'xlsx')} className="gap-2 text-xs">
                            <Download className="h-3.5 w-3.5" /> Excel
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Info notice */}
        <div className="p-4 rounded-xl border border-muted bg-muted/30 flex items-start gap-3">
          <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted-foreground">
            PDF and Excel downloads from this catalogue contain the saved summary details. Full chart-rich statistical and subgroup exports are available in the Data Intelligence workspace. Transaction-level, CRM-detail and team-performance exports are not offered here yet.
          </p>
        </div>
      </div>
    </PageTransition>
  );
}
