import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { STATUSES } from '@/lib/constants';
import { adminOr401, bad, json } from '@/lib/api';

const schema = z.object({
  status: z.enum(STATUSES).optional(),
  final_price: z.number().min(0).max(10_000_000).nullable().optional(),
  final_weight_g: z.number().min(0).max(1_000_000).nullable().optional(),
  internal_notes: z.string().max(5000).optional(),
  customer_notes: z.string().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOr401();
  if (denied) return denied;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const { error } = await adminClient().from('orders').update({ ...p.data, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return bad('server', 500);
  return json({ ok: true });
}
