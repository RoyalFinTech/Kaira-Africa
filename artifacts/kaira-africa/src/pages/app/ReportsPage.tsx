import { motion } from 'framer-motion';
import {
  FileText, TrendingUp, Users, Activity, Download, RefreshCw, Package, PiggyBank, Briefcase,
  CheckCircle2, AlertCircle, BarChart3, Eye, ChevronDown, ChevronUp,
  Database, ShieldCheck, ClipboardList
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageTransition } from '@/components/common/PageTransition';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useGetMe,
  useListReports,
  useGenerateReport,
  getListReportsQueryKey,
} from '@workspace/api-client-react';
import { formatDate } from '@/lib/utils';
import { apiRequestBlob, apiRequestJson } from '@/lib/api-client';

type SnapshotTable = {
  name: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
};
type SnapshotExplanation = {
  provider: 'openai' | 'deterministic';
  snapshotHash: string;
  explanation: { observations: string[]; interpretations: string[]; recommendedActions: string[]; limitations: string[] };
};

type ReportSnapshot = {
  id: string;
  reportId: string;
  reportType: string;
  filters: Record<string, string>;
  timezone: string;
  methodVersion: string;
  sourceCoverage: {
    status?: string;
    sourceTables?: string[];
    aggregateOnly?: boolean;
    personalDataIncluded?: boolean;
    suppressedSmallCells?: number;
  };
  sourceWatermarks: Record<string, string | null>;
  payload: {
    metrics?: Record<string, string | number | boolean | null>;
    tables?: SnapshotTable[];
    privacy?: { minimumCellSize?: number; suppressedCustomerCount?: number };
  };
  contentHash: string;
  createdAt: string;
};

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
    type: 'daily_ledger' as const,
    name: 'Daily Ledger Report',
    description: 'Recorded cash activity by currency, entry type and status, with receivables shown separately and never counted as cash received.',
    icon: ClipboardList,
    color: 'text-cyan-600',
    bg: 'bg-cyan-50 dark:bg-cyan-950/20',
  },
  {
    type: 'inventory' as const,
    name: 'Inventory Report',
    description: 'Current stock, cost and retail valuation by currency, reorder risks, and period movement activity.',
    icon: Package,
    color: 'text-orange-600',
    bg: 'bg-orange-50 dark:bg-orange-950/20',
  },
  {
    type: 'savings' as const,
    name: 'Savings Report',
    description: 'Period savings deposits and withdrawals, current goals, and lifetime recorded balances by currency. Not external wallet balances.',
    icon: PiggyBank,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 dark:bg-emerald-950/20',
  },
  {
    type: 'investment' as const,
    name: 'Investment Report',
    description: 'Recorded daily sales and expenses alongside separate investment-plan forecasts, grouped by currency.',
    icon: Briefcase,
    color: 'text-indigo-600',
    bg: 'bg-indigo-50 dark:bg-indigo-950/20',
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

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function SnapshotTableView({ table }: { table: SnapshotTable }) {
  const numericColumns = table.columns.map((column, index) => ({
    column, index,
    values: table.rows.map(row => {
      const value = row[index];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string' && /^-?\\d+(?:\\.\\d+)?$/.test(value.trim())) return Number(value);
      return null;
    }),
  })).filter(item => item.values.some(value => value !== null));
  const [metricIndex, setMetricIndex] = useState(numericColumns[0]?.index ?? -1);
  const [selectedRow, setSelectedRow] = useState<number | null>(null);
  const metric = numericColumns.find(item => item.index === metricIndex);
  const maxMagnitude = metric ? Math.max(1, ...metric.values.map(value => Math.abs(value ?? 0))) : 1;
  return (
    <div className="mb-3 overflow-hidden rounded-lg border bg-background">
      <div className="border-b px-3 py-2 text-sm font-medium">{table.name}</div>
      {metric && <div className="space-y-2 border-b p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold">Snapshot chart · select a bar to inspect its table row</p>
          <select aria-label={'Chart metric for ' + table.name} value={metricIndex} onChange={event => { setMetricIndex(Number(event.target.value)); setSelectedRow(null); }} className="rounded-md border bg-background px-2 py-1 text-xs">
            {numericColumns.map(item => <option key={item.index} value={item.index}>{item.column}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          {table.rows.map((row, rowIndex) => {
            const value = metric.values[rowIndex];
            if (value === null || value === undefined) return null;
            const width = Math.max(1, Math.abs(value) / maxMagnitude * 100);
            return <button type="button" key={rowIndex} onClick={() => setSelectedRow(selectedRow === rowIndex ? null : rowIndex)} aria-pressed={selectedRow === rowIndex} className={'grid w-full grid-cols-[minmax(0,1fr)_minmax(5rem,2fr)_auto] items-center gap-2 rounded-md p-1 text-left text-xs ' + (selectedRow === rowIndex ? 'bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted/60')}>
              <span className="truncate">{row[0] === null || row[0] === undefined ? 'Row ' + (rowIndex + 1) : String(row[0])}</span>
              <span className="h-2 overflow-hidden rounded bg-muted"><span className="block h-full rounded bg-primary" style={{ width: width + '%' }} /></span>
              <span className="min-w-[4rem] text-right tabular-nums">{displayValue(row[metricIndex])}</span>
            </button>;
          })}
        </div>
        {selectedRow !== null && <div className="rounded-md border bg-muted/30 p-2 text-xs" aria-live="polite">
          <p className="mb-1 font-semibold">Selected aggregate row · {selectedRow + 1}</p>
          <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">{table.columns.map((column, index) => <div key={column + index} className="flex justify-between gap-2"><dt className="text-muted-foreground">{column}</dt><dd className="break-all text-right font-medium">{displayValue(table.rows[selectedRow]?.[index])}</dd></div>)}</dl>
          <p className="mt-1 text-[10px] text-muted-foreground">Values are taken directly from this saved snapshot; no live source rows are queried.</p>
        </div>}
      </div>}
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead className="bg-muted/60"><tr>{table.columns.map((column, columnIndex) => <th key={column + columnIndex} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{column}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, rowIndex) => (
            <tr key={rowIndex} onClick={() => setSelectedRow(rowIndex)} className={'border-t ' + (selectedRow === rowIndex ? 'bg-primary/10' : '')}>
              {table.columns.map((_, columnIndex) => <td key={columnIndex} className="max-w-[260px] break-words px-3 py-2 tabular-nums">{displayValue(row[columnIndex])}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function SnapshotDetails({ snapshot, loading, error }: {
  snapshot?: ReportSnapshot;
  loading: boolean;
  error: Error | null;
}) {
  const [explanation, setExplanation] = useState<SnapshotExplanation | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);
  const [explanationError, setExplanationError] = useState<string | null>(null);
  const explainSnapshot = async () => {
    if (!snapshot) return;
    setExplanationLoading(true);
    setExplanationError(null);
    try {
      const result = await apiRequestJson<SnapshotExplanation>('/reports/' + snapshot.reportId + '/explanation', { method: 'POST' });
      setExplanation(result);
    } catch (cause) {
      setExplanationError(cause instanceof Error ? cause.message : 'Could not explain this snapshot.');
    } finally {
      setExplanationLoading(false);
    }
  };
  if (loading) {
    return <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground" role="status">Loading the saved report snapshot…</div>;
  }
  if (error) {
    return <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive" role="alert">Could not load this snapshot: {error.message}</div>;
  }
  if (!snapshot) return null;

  const metrics = Object.entries(snapshot.payload?.metrics ?? {});
  const tables = Array.isArray(snapshot.payload?.tables) ? snapshot.payload.tables : [];
  const sourceTables = snapshot.sourceCoverage?.sourceTables ?? [];

  return (
    <section className="space-y-4 rounded-xl border bg-muted/20 p-4" aria-label="Saved report snapshot details">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4 text-green-600" />
          Immutable snapshot
        </div>
        <Badge variant="outline">{snapshot.sourceCoverage?.status ?? 'Coverage not stated'}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Captured</p>
          <p className="mt-1 text-sm font-medium">{formatDate(new Date(snapshot.createdAt), 'MMM dd, yyyy HH:mm')}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Reporting timezone</p>
          <p className="mt-1 text-sm font-medium break-all">{snapshot.timezone}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs text-muted-foreground">Method version</p>
          <p className="mt-1 text-sm font-medium break-all">{snapshot.methodVersion}</p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">Reporting window (UTC boundaries)</p>
        <p className="text-xs break-all">{snapshot.filters?.startInclusive ?? 'Not recorded'} → {snapshot.filters?.endExclusive ?? 'Not recorded'} <span className="text-muted-foreground">({snapshot.filters?.rangeSemantics ?? 'range semantics not recorded'})</span></p>
        <p className="text-xs text-muted-foreground">Currency filter: {snapshot.filters?.currency ?? 'ALL (not recorded)'}</p>
      </div>

      {metrics.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Aggregate metrics</h4>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {metrics.map(([key, value]) => (
              <div key={key} className="min-w-0 rounded-lg border bg-background p-3">
                <p className="truncate text-xs capitalize text-muted-foreground">{key.replace(/([A-Z])/g, ' $1')}</p>
                <p className="mt-1 break-words text-base font-semibold tabular-nums">{displayValue(value)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h4 className="mb-2 text-sm font-semibold">Snapshot tables</h4>
        {tables.length === 0 ? (
          <p className="rounded-lg border bg-background p-3 text-sm text-muted-foreground">No aggregate tables were recorded in this snapshot.</p>
        ) : tables.map((table, tableIndex) => <SnapshotTableView key={table.name + tableIndex} table={table} />)}
      </div>

      <div className="space-y-2 border-t pt-3">
        <div className="flex items-center gap-2 text-sm font-semibold"><Database className="h-4 w-4" /> Source and privacy evidence</div>
        <p className="text-xs text-muted-foreground">Source tables: {sourceTables.length ? sourceTables.join(', ') : 'Not recorded'}</p>
        <p className="text-xs text-muted-foreground">Aggregate-only: {displayValue(snapshot.sourceCoverage?.aggregateOnly)} · Personal data included: {displayValue(snapshot.sourceCoverage?.personalDataIncluded)}</p>
        {typeof snapshot.sourceCoverage?.suppressedSmallCells === 'number' && <p className="text-xs text-muted-foreground">Suppressed small cells: {snapshot.sourceCoverage.suppressedSmallCells}</p>}
        {typeof snapshot.payload?.privacy?.minimumCellSize === 'number' && <p className="text-xs text-muted-foreground">Minimum privacy group size: {snapshot.payload.privacy.minimumCellSize}</p>}
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Content SHA-256</p>
          <code className="block break-all rounded bg-background p-2 text-[11px]">{snapshot.contentHash}</code>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Source watermarks</p>
          {Object.entries(snapshot.sourceWatermarks ?? {}).map(([source, watermark]) => (
            <p key={source} className="break-all text-xs text-muted-foreground">{source}: {watermark ?? 'No records at capture'}</p>
          ))}
        </div>
      </div>
      <div className="space-y-3 border-t pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">AI explanation</h4>
            <p className="text-xs text-muted-foreground">Generated from this immutable aggregate snapshot, not live business records.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void explainSnapshot()} disabled={explanationLoading} className="gap-2">
            <ShieldCheck className="h-3.5 w-3.5" /> {explanationLoading ? 'Explaining…' : explanation ? 'Regenerate explanation' : 'Explain this snapshot'}
          </Button>
        </div>
        {explanationError && <p className="text-xs text-destructive" role="alert">{explanationError}</p>}
        {explanation && <div className="space-y-3 rounded-lg border bg-background p-3">
          <Badge variant="outline">{explanation.provider === 'openai' ? 'AI-generated' : 'Evidence-based fallback'}</Badge>
          {[
            { title: 'Observed facts', items: explanation.explanation.observations },
            { title: 'Interpretation', items: explanation.explanation.interpretations },
            { title: 'Suggested actions', items: explanation.explanation.recommendedActions },
            { title: 'Limitations', items: explanation.explanation.limitations },
          ].map(section => <div key={section.title}>
            <p className="mb-1 text-xs font-semibold">{section.title}</p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {section.items.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </div>)}
          <p className="break-all text-[10px] text-muted-foreground">Evidence hash: {explanation.snapshotHash}</p>
        </div>}
      </div>
      <p className="text-xs text-muted-foreground">Charts and selectable table rows are derived only from this saved aggregate snapshot. Selecting a bar highlights its matching aggregate row; no live source query or customer/transaction-level drill-down is performed.</p>
    </section>
  );
}

type SavedReportDefinition = {
  id: string;
  name: string;
  description: string;
  type: string;
  filters: { startDate?: string; endDate?: string; timezone?: string; currency?: string; period?: string };
  createdAt: string;
};

type ShareRecipient = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  accessRole: string;
  status: string;
};
type ShareGrant = {
  id: string;
  recipientUserId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  role: string;
  canView: boolean;
  canDownload: boolean;
  revokedAt: string | null;
};
type ShareEvent = {
  action: string;
  recipientUserId: string;
  actorUserId: string;
  permissions: { canView?: boolean; canDownload?: boolean } | null;
  createdAt: string;
};

function ReportAccessPanel({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<ShareRecipient[]>([]);
  const [grants, setGrants] = useState<ShareGrant[]>([]);
  const [events, setEvents] = useState<ShareEvent[]>([]);
  const [recipientId, setRecipientId] = useState('');
  const [canView, setCanView] = useState(true);
  const [canDownload, setCanDownload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const [team, access] = await Promise.all([
        apiRequestJson<ShareRecipient[]>('/team?status=active'),
        apiRequestJson<{ grants: ShareGrant[]; events: ShareEvent[] }>('/reports/' + reportId + '/access'),
      ]);
      setMembers(team.filter(member => member.status === 'active' && (member.accessRole === 'manager' || member.accessRole === 'staff')));
      setGrants(access.grants);
      setEvents(access.events);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Report access could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (open) void refresh(); }, [open, reportId]);

  const saveGrant = async () => {
    if (!recipientId || (!canView && !canDownload)) {
      setError('Choose a team member and at least one permission.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequestJson('/reports/' + reportId + '/access', {
        method: 'POST',
        body: JSON.stringify({ recipientUserId: recipientId, canView, canDownload }),
      });
      setRecipientId('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The report permission could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const revokeGrant = async (grant: ShareGrant) => {
    setSaving(true);
    setError(null);
    try {
      await apiRequestJson('/reports/' + reportId + '/access/' + grant.recipientUserId, { method: 'DELETE' });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The report permission could not be revoked.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3 border-t pt-3" aria-label="Report sharing controls">
      <Button size="sm" variant="outline" onClick={() => setOpen(value => !value)} aria-expanded={open}>
        <ShieldCheck className="mr-2 h-3.5 w-3.5" /> {open ? 'Hide sharing controls' : 'Manage sharing'}
      </Button>
      {open && <div className="space-y-4 rounded-lg border bg-muted/20 p-3">
        <div>
          <h4 className="text-sm font-semibold">Grant report access</h4>
          <p className="text-xs text-muted-foreground">Only active managers and staff in this business can be selected. View and download permissions are independent.</p>
        </div>
        {loading ? <p className="text-xs text-muted-foreground" role="status">Loading team and access history…</p> : <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium">Team member
              <select value={recipientId} onChange={event => setRecipientId(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                <option value="">Select a manager or staff member</option>
                {members.map(member => <option key={member.id} value={member.id}>{member.firstName} {member.lastName} · {member.accessRole}{member.email ? ' · ' + member.email : ''}</option>)}
              </select>
            </label>
            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={canView} onChange={event => setCanView(event.target.checked)} /> View snapshot and explanation</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={canDownload} onChange={event => setCanDownload(event.target.checked)} /> Download PDF and Excel</label>
            </div>
          </div>
          <Button size="sm" onClick={() => void saveGrant()} disabled={saving || !recipientId || (!canView && !canDownload)}>{saving ? 'Saving…' : 'Save permissions'}</Button>
          <div className="space-y-2">
            <h5 className="text-xs font-semibold">Current and revoked grants</h5>
            {grants.length === 0 ? <p className="text-xs text-muted-foreground">No report-specific grants have been recorded.</p> : grants.map(grant => <div key={grant.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-2">
              <div className="min-w-0">
                <p className="text-xs font-medium">{grant.firstName} {grant.lastName} · {grant.role}</p>
                <p className="text-xs text-muted-foreground">{grant.revokedAt ? 'Revoked' : [grant.canView ? 'View' : '', grant.canDownload ? 'Download' : ''].filter(Boolean).join(' + ') + ' access'}{grant.email ? ' · ' + grant.email : ''}</p>
              </div>
              {!grant.revokedAt && <Button size="sm" variant="outline" disabled={saving} onClick={() => void revokeGrant(grant)}>Revoke</Button>}
            </div>)}
          </div>
          <div className="space-y-1">
            <h5 className="text-xs font-semibold">Permission-change history</h5>
            {events.length === 0 ? <p className="text-xs text-muted-foreground">No permission changes recorded.</p> : events.slice(0, 20).map((event, index) => <p key={event.createdAt + index} className="break-words text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()} · {event.action} · {event.permissions?.canView ? 'view ' : ''}{event.permissions?.canDownload ? 'download' : ''}</p>)}
          </div>
        </>}
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>}
    </section>
  );
}

export default function ReportsPage() {
  const { data: reports = [], isLoading } = useListReports();
  const { data: me } = useGetMe();
  const canManageReportSharing = me?.role === 'owner' || me?.role === 'admin';
  const queryClient = useQueryClient();
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState('ALL');
  const [definitions, setDefinitions] = useState<SavedReportDefinition[]>([]);
  const [definitionName, setDefinitionName] = useState('');
  const [definitionType, setDefinitionType] = useState<typeof reportDefs[number]['type']>('revenue');
  const [definitionsError, setDefinitionsError] = useState<string | null>(null);
  const [definitionsBusy, setDefinitionsBusy] = useState(false);
  const currencyValid = /^(ALL|[A-Z]{3})$/.test(currency);

  const snapshotQuery = useQuery({
    queryKey: ['report-snapshot-detail', expandedReportId],
    queryFn: () => apiRequestJson<ReportSnapshot>('/reports/' + expandedReportId + '/snapshot'),
    enabled: Boolean(expandedReportId),
    staleTime: Infinity,
    retry: 1,
  });

  const generateReport = useGenerateReport({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
      },
    },
  });

  const refreshDefinitions = async () => {
    try {
      const rows = await apiRequestJson<SavedReportDefinition[]>('/reports/definitions');
      setDefinitions(rows);
      setDefinitionsError(null);
    } catch (cause) {
      setDefinitionsError(cause instanceof Error ? cause.message : 'Saved report definitions could not be loaded.');
    }
  };

  useEffect(() => { void refreshDefinitions(); }, []);

  const saveDefinition = async () => {
    if (!definitionName.trim()) {
      setDefinitionsError('Enter a name for this saved report definition.');
      return;
    }
    setDefinitionsBusy(true);
    setDefinitionsError(null);
    try {
      const filters = {
        period: 'month',
        timezone: 'UTC',
        currency: ['revenue', 'transaction', 'daily_ledger', 'inventory', 'savings', 'investment'].includes(definitionType) ? currency : 'ALL',
        ...(startDate && endDate ? { startDate, endDate } : {}),
      };
      await apiRequestJson('/reports/definitions', {
        method: 'POST',
        body: JSON.stringify({ name: definitionName.trim(), description: 'Saved from the Reports workspace.', type: definitionType, filters }),
      });
      setDefinitionName('');
      await refreshDefinitions();
    } catch (cause) {
      setDefinitionsError(cause instanceof Error ? cause.message : 'The report definition could not be saved.');
    } finally {
      setDefinitionsBusy(false);
    }
  };

  const runDefinition = (definition: SavedReportDefinition) => {
    if (!reportDefs.some(item => item.type === definition.type)) {
      setDefinitionsError('This saved definition uses a report type that is not available in the current Reports catalogue.');
      return;
    }
    const filters = definition.filters ?? {};
    generateReport.mutate({
      data: {
        type: definition.type as typeof reportDefs[number]['type'],
        period: filters.period ?? 'month',
        ...(filters.startDate && filters.endDate ? { startDate: filters.startDate, endDate: filters.endDate } : {}),
        currency: filters.currency ?? 'ALL',
      },
    });
  };

  const archiveDefinition = async (definition: SavedReportDefinition) => {
    setDefinitionsBusy(true);
    setDefinitionsError(null);
    try {
      await apiRequestJson('/reports/definitions/' + definition.id + '/archive', { method: 'POST' });
      await refreshDefinitions();
    } catch (cause) {
      setDefinitionsError(cause instanceof Error ? cause.message : 'The report definition could not be archived.');
    } finally {
      setDefinitionsBusy(false);
    }
  };

  const getReport = (type: string) => reports.find((r) => r.type === type);

  const handleGenerate = (type: typeof reportDefs[number]['type']) => {
    generateReport.mutate({ data: { type, period: 'month', ...(startDate && endDate ? { startDate, endDate } : {}), currency: ['revenue', 'transaction', 'daily_ledger', 'inventory', 'savings', 'investment'].includes(type) ? currency : 'ALL' } });
  };

  const handleExport = async (report: (typeof reports)[number], format: 'pdf' | 'xlsx') => {
    try {
      const blob = await apiRequestBlob('/reports/' + report.id + '/export/' + format);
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
        <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-primary/10 via-background to-sky-500/10 p-5 sm:p-6">
          <div className="absolute -right-6 -top-10 h-36 w-36 rounded-full bg-sky-500/10 blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><FileText className="h-7 w-7" /></div><div><h1 className="font-display mb-1 text-3xl font-bold text-foreground">Reports</h1><p className="text-sm text-muted-foreground">Generate, inspect and export immutable, source-backed aggregate report snapshots.</p></div></div>
        </div>

        <section className="rounded-xl border bg-card p-4" aria-label="Report generation filters">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-foreground">Report filters</h2>
            <p className="text-xs text-muted-foreground">Choose an inclusive date range. Leave both dates empty to use the selected period (last 30 days).</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs font-medium text-foreground">Start date
              <input type="date" value={startDate} max={endDate || undefined} onChange={event => setStartDate(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="space-y-1 text-xs font-medium text-foreground">End date
              <input type="date" value={endDate} min={startDate || undefined} onChange={event => setEndDate(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="space-y-1 text-xs font-medium text-foreground">Currency (financial and operational reports)
              <input type="text" inputMode="text" autoCapitalize="characters" maxLength={3} value={currency} onChange={event => setCurrency(event.target.value.toUpperCase())} placeholder="ALL or ISO code" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
          </div>
          {Boolean(startDate) !== Boolean(endDate) && <p className="mt-2 text-xs text-destructive" role="alert">Enter both dates to use a custom range.</p>}
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Saved report definitions">
          <div>
            <h2 className="text-sm font-semibold">Saved report definitions</h2>
            <p className="text-xs text-muted-foreground">Save reusable report types and filters, then regenerate a fresh immutable snapshot when needed.</p>
          </div>
          {canManageReportSharing && <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <input aria-label="Saved report name" value={definitionName} onChange={event => setDefinitionName(event.target.value)} placeholder="e.g. Monthly GMD sales" maxLength={100} className="rounded-md border bg-background px-3 py-2 text-sm" />
            <select aria-label="Saved report type" value={definitionType} onChange={event => setDefinitionType(event.target.value as typeof reportDefs[number]['type'])} className="rounded-md border bg-background px-3 py-2 text-sm">
              {reportDefs.map(def => <option key={def.type} value={def.type}>{def.name}</option>)}
            </select>
            <Button size="sm" onClick={() => void saveDefinition()} disabled={definitionsBusy || !definitionName.trim()}>{definitionsBusy ? 'Saving…' : 'Save current filters'}</Button>
          </div>}
          {definitions.length === 0 ? <p className="text-xs text-muted-foreground">No saved definitions yet.</p> : <div className="space-y-2">
            {definitions.map(definition => <div key={definition.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{definition.name}</p>
                <p className="text-xs text-muted-foreground">{definition.type} · {definition.filters?.startDate && definition.filters?.endDate ? definition.filters.startDate + ' to ' + definition.filters.endDate : (definition.filters?.period ?? 'month')} · {definition.filters?.currency ?? 'ALL currencies'} · {definition.filters?.timezone ?? 'UTC'}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => runDefinition(definition)} disabled={generateReport.isPending}>Regenerate</Button>
                {canManageReportSharing && <Button size="sm" variant="ghost" onClick={() => void archiveDefinition(definition)} disabled={definitionsBusy}>Archive</Button>}
              </div>
            </div>)}
          </div>}
          {definitionsError && <p role="alert" className="text-xs text-destructive">{definitionsError}</p>}
        </section>

        {isLoading ? (
          <div className="rounded-xl border p-6 text-sm text-muted-foreground" role="status">Loading reports…</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reportDefs.map((def, i) => {
              const report = getReport(def.type);
              const isGenerating = generateReport.isPending && generateReport.variables?.data.type === def.type;
              const isDone = report?.status === 'available';
              const isExpanded = Boolean(report && expandedReportId === report.id);

              return (
                <motion.div key={def.type} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                  <Card className="h-full transition-shadow hover:shadow-md">
                    <CardContent className="space-y-4 p-6">
                      <div className="flex items-start gap-4">
                        <div className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${def.bg}`}>
                          <def.icon className={`h-5 w-5 ${def.color}`} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-foreground">{def.name}</h3>
                            {isDone && !isGenerating && <Badge variant="outline" className="border-green-200 bg-green-50 text-xs text-green-700"><CheckCircle2 className="mr-1 h-3 w-3" /> Ready</Badge>}
                          </div>
                          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{def.description}</p>
                          {report?.description && <p className="mb-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-foreground/80">{report.description}</p>}
                          <p className="mb-4 text-xs text-muted-foreground/70">
                            {report?.generatedAt ? `Last generated: ${formatDate(new Date(report.generatedAt), 'MMM dd, yyyy HH:mm')}` : 'Not yet generated'}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" variant={isDone ? 'outline' : 'default'} onClick={() => handleGenerate(def.type)} disabled={isGenerating || (Boolean(startDate) !== Boolean(endDate)) || (['revenue', 'transaction', 'daily_ledger', 'inventory', 'savings', 'investment'].includes(def.type) && !currencyValid)} className="gap-2 text-xs">
                              {isGenerating ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Generating…</> : <><RefreshCw className="h-3.5 w-3.5" /> {isDone ? 'Regenerate' : 'Generate'}</>}
                            </Button>
                            <Button size="sm" variant="outline" disabled={!report || !report.canDownload || isGenerating} onClick={() => report && void handleExport(report, 'pdf')} className="gap-2 text-xs"><Download className="h-3.5 w-3.5" /> PDF</Button>
                            <Button size="sm" variant="outline" disabled={!report || !report.canDownload || isGenerating} onClick={() => report && void handleExport(report, 'xlsx')} className="gap-2 text-xs"><Download className="h-3.5 w-3.5" /> Excel</Button>
                            {report?.canView && (
                              <Button size="sm" variant="ghost" aria-expanded={isExpanded} onClick={() => setExpandedReportId(isExpanded ? null : report.id)} className="gap-2 text-xs">
                                <Eye className="h-3.5 w-3.5" /> {isExpanded ? 'Hide snapshot' : 'View snapshot'} {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                      {isExpanded && <SnapshotDetails snapshot={snapshotQuery.data} loading={snapshotQuery.isLoading || snapshotQuery.isFetching} error={snapshotQuery.error instanceof Error ? snapshotQuery.error : null} />}
                      {report && canManageReportSharing && <ReportAccessPanel reportId={report.id} />}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        <div className="flex items-start gap-3 rounded-xl border border-muted bg-muted/30 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">PDF and Excel downloads are generated from the same immutable snapshot shown above. Values remain grouped by original currency; Daily Ledger receivables are separate from cash activity; inventory stock valuation and movements are separate; customer snapshots contain aggregate counts only; savings balances use recorded entries rather than external wallet data; investment forecasts are separate from recorded actuals. Transaction-level, CRM-detail, chart-series and team-performance drill-downs are not offered here yet.</p>
        </div>
      </div>
    </PageTransition>
  );
}
