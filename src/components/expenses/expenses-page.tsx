'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Search, Plus, Receipt, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { EXPENSE_CATEGORY_LABELS } from '@/lib/validations/expense';
import { ExpenseForm } from './expense-form';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExpenseRow = Record<string, any>;

interface Props {
  expenses: ExpenseRow[];
  clients: { id: string; company_legal_name: string }[];
  drivers: { id: string; full_name: string; client_id: string }[];
  vehicles: { id: string; unit_number: string; make: string; model: string; client_id: string }[];
  loads: { id: string; load_number: string; client_id: string }[];
}

function formatMoney(val: number | null | undefined) {
  if (val == null) return '—';
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(val: string | null) {
  if (!val) return '—';
  return new Date(val + 'T00:00:00').toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' });
}

export function ExpensesPage({ expenses, clients, drivers, vehicles, loads }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);

  const filtered = expenses.filter((e) => {
    const matchesSearch =
      e.description?.toLowerCase().includes(search.toLowerCase()) ||
      e.clients?.company_legal_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.drivers?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.loads?.load_number?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || e.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const totalAmount = filtered.reduce((sum: number, e: ExpenseRow) => sum + (Number(e.amount) || 0), 0);

  function openNew() {
    setEditingExpense(null);
    setSheetOpen(true);
  }

  function openEdit(expense: ExpenseRow) {
    setEditingExpense(expense);
    setSheetOpen(true);
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this expense?')) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('Failed to delete expense');
      return;
    }
    toast.success('Expense deleted');
    router.refresh();
  }

  function handleSaved() {
    setSheetOpen(false);
    setEditingExpense(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Expenses</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} expense{filtered.length !== 1 ? 's' : ''} &middot; Total: {formatMoney(totalAmount)}
          </p>
        </div>
        <Button onClick={openNew} className="bg-[#C41E3A] hover:bg-[#A51830] text-white">
          <Plus className="h-4 w-4 mr-2" />New Expense
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search description, company, driver, or load..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? 'all')}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Load</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-center">Reimb.</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                    <Receipt className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    No expenses found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-xs">{formatDate(e.expense_date)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">
                        {EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm max-w-[200px] truncate">{e.description || '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{e.clients?.company_legal_name ?? '—'}</TableCell>
                    <TableCell className="text-xs font-mono">{e.loads?.load_number ?? '—'}</TableCell>
                    <TableCell className="text-sm">{e.drivers?.full_name ?? '—'}</TableCell>
                    <TableCell className="text-sm font-medium text-right">{formatMoney(e.amount)}</TableCell>
                    <TableCell className="text-center">
                      {e.reimbursable ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-700 text-[10px]">Yes</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">No</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(e)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(e.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingExpense ? 'Edit Expense' : 'Add Expense'}</SheetTitle>
          </SheetHeader>
          <div className="mt-6">
            <ExpenseForm
              expense={editingExpense}
              clients={clients}
              drivers={drivers}
              vehicles={vehicles}
              loads={loads}
              onSaved={handleSaved}
              onCancel={() => setSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}