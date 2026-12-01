import { z } from 'zod';

export const EXPENSE_CATEGORIES = [
  'fuel',
  'tolls',
  'maintenance',
  'insurance',
  'permits',
  'factoring_fee',
  'dispatch_fee',
  'lumper',
  'detention',
  'other',
] as const;

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  fuel: 'Fuel',
  tolls: 'Tolls',
  maintenance: 'Maintenance',
  insurance: 'Insurance',
  permits: 'Permits',
  factoring_fee: 'Factoring Fee',
  dispatch_fee: 'Dispatch Fee',
  lumper: 'Lumper',
  detention: 'Detention',
  other: 'Other',
};

export const expenseFormSchema = z.object({
  client_id: z.string().min(1, 'Client is required'),
  load_id: z.string().default(''),
  driver_id: z.string().default(''),
  vehicle_id: z.string().default(''),
  expense_date: z.string().min(1, 'Date is required'),
  category: z.enum(EXPENSE_CATEGORIES).default('other'),
  description: z.string().default(''),
  amount: z.string().min(1, 'Amount is required'),
  receipt_url: z.string().default(''),
  reimbursable: z.boolean().default(false),
});

export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;