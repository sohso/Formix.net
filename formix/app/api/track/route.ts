import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { normalizePhone } from '@/lib/schemas';
import { bad, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';

// Verification = order number + the phone number on the order. Always the same generic 404 on mismatch.
export async function POST(req: Request) {
  if (limited(req, 'track', 10)) return bad('rate', 429);
  const p = z.object({ orderNumber: z.string().trim().max(20), phone: z.string().trim().max(30) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('not_found', 404);
  const { data } = await adminClient()
    .from('orders')
    .select('order_number,status,created_at,model_filename,material_name,color_name_en,color_name_ar,color_hex,quantity,estimated_price,final_price,customer_notes,phone,whatsapp')
    .eq('order_number', p.data.orderNumber.toUpperCase())
    .maybeSingle();
  const phone = normalizePhone(p.data.phone);
  if (!data || (data.phone !== phone && data.whatsapp !== phone)) return bad('not_found', 404);
  const { phone: _p, whatsapp: _w, ...safe } = data;
  return json(safe);
}
