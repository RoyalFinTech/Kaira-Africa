import { KairaLogo } from '@/components/common/KairaLogo';
import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Plus, Search, UserCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageTransition } from '@/components/common/PageTransition';
import { EmptyState } from '@/components/common/EmptyState';
import {
  useListCustomers,
  useCreateCustomer,
  getListCustomersQueryKey,
  ApiError,
} from '@workspace/api-client-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequestJson } from '@/lib/api-client';
import { formatCurrency, formatRelativeTime, getInitials } from '@/lib/utils';

function AddCustomerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', company: '', country: '', city: '' });
  const [error, setError] = useState<string | null>(null);

  const createCustomer = useCreateCustomer({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCustomersQueryKey() });
        queryClient.invalidateQueries({ queryKey: ["customer-summary"] });
        setForm({ firstName: '', lastName: '', email: '', phone: '', company: '', country: '', city: '' });
        onOpenChange(false);
      },
      onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create customer'),
    },
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    createCustomer.mutate({
      data: {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email || undefined,
        phone: form.phone || undefined,
        company: form.company || undefined,
        country: form.country || undefined,
        city: form.city || undefined,
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Customer</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="company">Company</Label>
              <Input id="company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="country">Country</Label>
              <Input id="country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
          </div>
          {error && <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" role="alert"><KairaLogo width={26} className="shrink-0 rounded bg-white p-0.5" /><span>{error}</span></div>}
          <DialogFooter>
            <Button type="submit" disabled={createCustomer.isPending}>
              {createCustomer.isPending ? 'Adding…' : 'Add Customer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const pageSize = 20;
  const summary = useQuery({ queryKey: ['customer-summary'], queryFn: () => apiRequestJson<{ totalCustomers: number; activeCustomers: number; revenueByCurrency: Record<string, number> }>('/customers/summary') });

  // Debounced so real API requests don't fire on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isError } = useListCustomers({
    search: debouncedSearch || undefined,
    // "all" is a UI-only sentinel value — the backend only accepts
    // active/inactive and would 400 on a literal "all".
    status: statusFilter === 'all' ? undefined : (statusFilter as 'active' | 'inactive'),
    page: pageNumber,
    limit: pageSize,
  });

  const customers = data?.customers || [];
  const activeCount = summary.data?.activeCustomers ?? 0;
  const revenueEntries = Object.entries(summary.data?.revenueByCurrency ?? {}).filter(([, amount]) => amount > 0);
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-primary/10 via-background to-emerald-500/10 p-5 sm:p-6">
          <div className="absolute -right-6 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-2xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><UserCheck className="h-7 w-7" /></div>
              <div><h1 className="font-display text-3xl font-bold">Customers</h1><p className="mt-1 text-muted-foreground">Manage customer relationships, history and follow-ups in one place.</p></div>
            </div>
            <Button onClick={() => setAddOpen(true)}><Plus className="mr-2 h-4 w-4" />Add Customer</Button>
          </div>
        </div>

        <AddCustomerDialog open={addOpen} onOpenChange={setAddOpen} />

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Customers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-display text-2xl font-bold">{summary.isLoading || summary.isError ? "—" : summary.data?.totalCustomers ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-display text-2xl font-bold text-primary">{summary.isLoading || summary.isError ? "—" : activeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">{summary.isError ? <p className="text-sm text-muted-foreground">Unavailable</p> : summary.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : revenueEntries.length ? revenueEntries.map(([currency, amount]) => <p key={currency} className="font-display text-lg font-bold">{new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount)}</p>) : <p className="text-sm text-muted-foreground">No completed customer payments</p>}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search customers..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPageNumber(1); }}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPageNumber(1); }}>
                <SelectTrigger className="w-full md:w-[200px]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Customer List */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 space-y-3 animate-pulse">
                {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-muted rounded-lg" />)}
              </div>
            ) : isError ? (
              <div className="p-8 text-center text-sm text-destructive" role="alert">Could not load customers. Check your connection and try again.</div>
            ) : customers.length > 0 ? (
              <div className="divide-y divide-border">
                {customers.map((customer, idx) => (
                  <Link key={customer.id} href={`/customers/${customer.id}`}>
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <Avatar className="h-12 w-12 bg-primary">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {getInitials(customer.firstName, customer.lastName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground">
                          {customer.firstName} {customer.lastName}
                        </p>
                        <p className="text-sm text-muted-foreground truncate">
                          {customer.company || customer.email}
                        </p>
                      </div>
                      <div className="hidden md:block text-sm text-muted-foreground">
                        {customer.country}
                      </div>
                      <div className="hidden lg:block">
                        <p className="font-display font-semibold text-foreground">
                          {formatCurrency(customer.totalSpend)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {customer.transactionCount} transactions
                        </p>
                      </div>
                      <div className="hidden md:block text-sm text-muted-foreground">
                        {customer.lastTransactionAt ? formatRelativeTime(customer.lastTransactionAt) : 'No activity'}
                      </div>
                      <StatusBadge status={customer.status as any} />
                    </motion.div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-8">
                <EmptyState
                  icon={UserCheck}
                  title="No customers found"
                  description={
                    debouncedSearch || statusFilter !== 'all'
                      ? 'Try adjusting your search or filters'
                      : 'Add your first customer to get started'
                  }
                />
              </div>
            )}
          </CardContent>
        </Card>
        {data && data.total > pageSize && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
            <p className="text-sm text-muted-foreground">Showing {(pageNumber - 1) * pageSize + 1}–{Math.min(pageNumber * pageSize, data.total)} of {data.total} customers</p>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((value) => Math.max(1, value - 1))}>Previous</Button>
              <span className="min-w-16 text-center text-sm text-muted-foreground">Page {pageNumber} of {totalPages}</span>
              <Button type="button" size="sm" variant="outline" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((value) => Math.min(totalPages, value + 1))}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
