import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/supabase/get-auth-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { ExpensesPage } from '@/components/expenses/expenses-page';

export default async function ExpensesRoute() {
  const user = await getAuthUser();
  if (!user || user.role !== 'admin') redirect('/dashboard');

  const admin = createAdminClient();

  const [
    { data: expenses },
    { data: clients },
    { data: drivers },
    { data: vehicles },
    { data: loads },
  ] = await Promise.all([
    admin
      .from('expenses')
      .select('*, clients(company_legal_name), drivers(full_name), vehicles(unit_number), loads(load_number)')
      .order('expense_date', { ascending: false })
      .limit(200),
    admin.from('clients').select('id, company_legal_name').eq('status', 'active').order('company_legal_name'),
    admin.from('drivers').select('id, full_name, client_id').eq('status', 'active').order('full_name'),
    admin.from('vehicles').select('id, unit_number, make, model, client_id').eq('status', 'active').order('unit_number'),
    admin.from('loads').select('id, load_number, client_id').order('created_at', { ascending: false }).limit(100),
  ]);

  return (
    <ExpensesPage
      expenses={expenses ?? []}
      clients={clients ?? []}
      drivers={drivers ?? []}
      vehicles={vehicles ?? []}
      loads={loads ?? []}
    />
  );
}