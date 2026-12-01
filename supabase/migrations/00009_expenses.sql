-- Migration: Create expenses table for tracking company and per-load expenses

-- Expense category enum
CREATE TYPE expense_category AS ENUM (
  'fuel',
  'tolls',
  'maintenance',
  'insurance',
  'permits',
  'factoring_fee',
  'dispatch_fee',
  'lumper',
  'detention',
  'other'
);

-- Expenses table
CREATE TABLE expenses (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID REFERENCES clients(id) ON DELETE CASCADE,
  load_id     UUID REFERENCES loads(id) ON DELETE SET NULL,
  driver_id   UUID REFERENCES drivers(id) ON DELETE SET NULL,
  vehicle_id  UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category    expense_category NOT NULL DEFAULT 'other',
  description TEXT,
  amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  receipt_url TEXT,
  reimbursable BOOLEAN NOT NULL DEFAULT FALSE,
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_expenses_client_id ON expenses(client_id);
CREATE INDEX idx_expenses_load_id ON expenses(load_id);
CREATE INDEX idx_expenses_driver_id ON expenses(driver_id);
CREATE INDEX idx_expenses_expense_date ON expenses(expense_date);
CREATE INDEX idx_expenses_category ON expenses(category);

-- Auto-update updated_at
CREATE TRIGGER set_expenses_updated_at
  BEFORE UPDATE ON expenses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Enable RLS
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- RLS: Only admins can access expenses (financial data — same as invoices/payments)
CREATE POLICY expenses_admin ON expenses FOR ALL
  USING (is_admin());

-- Grant basic access to authenticated users (RLS will enforce restrictions)
GRANT ALL ON expenses TO authenticated;