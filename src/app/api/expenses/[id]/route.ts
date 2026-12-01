import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/supabase/get-auth-user';
import { createAdminClient } from '@/lib/supabase/admin';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  const body = await request.json();

  const updates: Record<string, unknown> = {};
  if (body.client_id !== undefined) updates.client_id = body.client_id || null;
  if (body.load_id !== undefined) updates.load_id = body.load_id || null;
  if (body.driver_id !== undefined) updates.driver_id = body.driver_id || null;
  if (body.vehicle_id !== undefined) updates.vehicle_id = body.vehicle_id || null;
  if (body.expense_date !== undefined) updates.expense_date = body.expense_date;
  if (body.category !== undefined) updates.category = body.category;
  if (body.description !== undefined) updates.description = body.description || null;
  if (body.amount !== undefined) updates.amount = parseFloat(body.amount) || 0;
  if (body.receipt_url !== undefined) updates.receipt_url = body.receipt_url || null;
  if (body.reimbursable !== undefined) updates.reimbursable = body.reimbursable;

  const admin = createAdminClient();
  const { data, error } = await admin.from('expenses').update(updates).eq('id', id).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  const admin = createAdminClient();
  const { error } = await admin.from('expenses').delete().eq('id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}