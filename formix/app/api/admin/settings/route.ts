import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { adminOr401, bad, json } from '@/lib/api';

const n = (max = 1_000_000) => z.number().min(0).max(max);
const schema = z.object({
  base_fee: n(), processing_fee: n(), support_fee: n(), min_order: n(), delivery_fee: n(),
  high_quality_percent: n(500), discount_percent: n(100), bulk_discount_qty: z.number().int().min(1).max(10000), bulk_discount_percent: n(100),
  layer_multipliers: z.record(z.string(), z.number().min(0.1).max(10)),
  estimator: z.object({
    wall_count: z.number().int().min(1).max(10), line_width: z.number().min(0.2).max(1.2), top_bottom_layers: z.number().int().min(1).max(12),
    waste_factor: z.number().min(1).max(2), support_density: z.number().min(0).max(1), support_height_factor: z.number().min(0).max(1),
  }),
});

export async function PUT(req: Request) {
  const denied = await adminOr401();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const { error } = await adminClient().from('settings').upsert({ id: 1, data: p.data });
  if (error) return bad('server', 500);
  return json({ ok: true });
}
