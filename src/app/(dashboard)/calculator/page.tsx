import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/supabase/get-auth-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { LoadCalculator } from '@/components/calculator/load-calculator';

export default async function CalculatorRoute() {
  const user = await getAuthUser();
  if (!user || user.role === 'client') redirect('/dashboard');

  const admin = createAdminClient();
  const [{ data: clients }] = await Promise.all([
    admin.from('clients').select('id, company_legal_name').eq('status', 'active').order('company_legal_name'),
  ]);

  return (
    <LoadCalculator
      clients={clients ?? []}
      userRole={user.role}
    />
  );
}