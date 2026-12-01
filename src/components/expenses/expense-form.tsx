'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import {
  expenseFormSchema,
  type ExpenseFormValues,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
} from '@/lib/validations/expense';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExpenseRecord = Record<string, any>;

interface Props {
  expense?: ExpenseRecord | null;
  clients: { id: string; company_legal_name: string }[];
  drivers: { id: string; full_name: string; client_id: string }[];
  vehicles: { id: string; unit_number: string; make: string; model: string; client_id: string }[];
  loads: { id: string; load_number: string; client_id: string }[];
  onSaved: () => void;
  onCancel: () => void;
}

export function ExpenseForm({ expense, clients, drivers, vehicles, loads, onSaved, onCancel }: Props) {
  const isEditing = !!expense;

  const form = useForm<ExpenseFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(expenseFormSchema) as any,
    defaultValues: {
      client_id: expense?.client_id ?? '',
      load_id: expense?.load_id ?? '',
      driver_id: expense?.driver_id ?? '',
      vehicle_id: expense?.vehicle_id ?? '',
      expense_date: expense?.expense_date ?? new Date().toISOString().slice(0, 10),
      category: expense?.category ?? 'other',
      description: expense?.description ?? '',
      amount: expense?.amount?.toString() ?? '',
      receipt_url: expense?.receipt_url ?? '',
      reimbursable: expense?.reimbursable ?? false,
    },
  });

  const selectedClientId = form.watch('client_id');
  const filteredDrivers = drivers.filter((d) => !selectedClientId || d.client_id === selectedClientId);
  const filteredVehicles = vehicles.filter((v) => !selectedClientId || v.client_id === selectedClientId);
  const filteredLoads = loads.filter((l) => !selectedClientId || l.client_id === selectedClientId);

  async function onSubmit(values: ExpenseFormValues) {
    const url = isEditing ? `/api/expenses/${expense.id}` : '/api/expenses';
    const method = isEditing ? 'PATCH' : 'POST';

    const body = {
      ...values,
      load_id: values.load_id || null,
      driver_id: values.driver_id || null,
      vehicle_id: values.vehicle_id || null,
      receipt_url: values.receipt_url || null,
      description: values.description || null,
    };

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error ?? 'Failed to save expense');
      return;
    }

    toast.success(isEditing ? 'Expense updated' : 'Expense added');
    onSaved();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label>Company *</Label>
        <Select value={form.watch('client_id')} onValueChange={(v) => form.setValue('client_id', v ?? '')}>
          <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
          <SelectContent>
            {clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.company_legal_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.formState.errors.client_id && (
          <p className="text-xs text-destructive">{form.formState.errors.client_id.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Date *</Label>
          <Input type="date" {...form.register('expense_date')} />
          {form.formState.errors.expense_date && (
            <p className="text-xs text-destructive">{form.formState.errors.expense_date.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label>Category *</Label>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <Select value={form.watch('category')} onValueChange={(v) => form.setValue('category', (v ?? 'other') as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {EXPENSE_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Amount *</Label>
        <Input type="number" step="0.01" min="0" placeholder="0.00" {...form.register('amount')} />
        {form.formState.errors.amount && (
          <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea rows={2} {...form.register('description')} placeholder="e.g. Fuel stop at Pilot, Memphis TN" />
      </div>

      <div className="space-y-2">
        <Label>Load</Label>
        <Select value={form.watch('load_id')} onValueChange={(v) => form.setValue('load_id', v ?? '')}>
          <SelectTrigger><SelectValue placeholder="None (company overhead)" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="">None (company overhead)</SelectItem>
            {filteredLoads.map((l) => (
              <SelectItem key={l.id} value={l.id}>{l.load_number}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Driver</Label>
          <Select value={form.watch('driver_id')} onValueChange={(v) => form.setValue('driver_id', v ?? '')}>
            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              {filteredDrivers.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Vehicle</Label>
          <Select value={form.watch('vehicle_id')} onValueChange={(v) => form.setValue('vehicle_id', v ?? '')}>
            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              {filteredVehicles.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.unit_number ? `Unit ${v.unit_number}` : `${v.make} ${v.model}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Receipt URL</Label>
        <Input {...form.register('receipt_url')} placeholder="https://..." />
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id="reimbursable"
          checked={form.watch('reimbursable')}
          onCheckedChange={(checked) => form.setValue('reimbursable', !!checked)}
        />
        <Label htmlFor="reimbursable" className="text-sm font-normal cursor-pointer">
          Reimbursable expense
        </Label>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={form.formState.isSubmitting} className="bg-[#C41E3A] hover:bg-[#A51830] text-white">
          {form.formState.isSubmitting ? 'Saving...' : isEditing ? 'Update Expense' : 'Add Expense'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}