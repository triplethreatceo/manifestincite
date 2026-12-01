import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/supabase/get-auth-user';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('expenses')
    .select('*, clients(company_legal_name), drivers(full_name), vehicles(unit_number), loads(load_number)')
    .order('expense_date', { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await request.json();

  const record: Record<string, unknown> = {
    client_id: body.client_id || null,
    load_id: body.load_id || null,
    driver_id: body.driver_id || null,
    vehicle_id: body.vehicle_id || null,
    expense_date: body.expense_date,
    category: body.category || 'other',
    description: body.description || null,
    amount: parseFloat(body.amount) || 0,
    receipt_url: body.receipt_url || null,
    reimbursable: body.reimbursable ?? false,
    created_by: user.id,
  };

  const admin = createAdminClient();
  const { data, error } = await admin.from('expenses').insert(record).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data, { status: 201 });
}