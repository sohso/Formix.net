import { randomInt } from 'crypto';
import { adminClient } from '@/lib/supabase/admin';
import { orderSchema, normalizePhone } from '@/lib/schemas';
import { buildQuote, QuoteError } from '@/lib/quote';
import { bad, fieldErrors, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';
import { notifyNewOrder } from '@/lib/notify';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const orderNumber = () => 'FMX-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export async function POST(req: Request) {
  if (limited(req, 'order', 8, 10 * 60_000)) return bad('rate', 429);
  const p = orderSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('validation', 400, { fields: fieldErrors(p.error.issues) });
  const d = p.data;

  try {
    // Weight and price are recomputed here. Anything the browser claims about price is ignored.
    const { quote, upload, material, color } = await buildQuote(d);
    const sb = adminClient();

    const base = {
      status: 'pending_review',
      upload_id: upload.id,
      model_filename: upload.original_name,
      model_path: upload.storage_path,
      material_id: material.id,
      material_name: material.name,
      color_id: color.id,
      color_name_en: color.name_en,
      color_name_ar: color.name_ar,
      color_hex: color.hex,
      layer_height: d.layerHeight,
      infill: d.infill,
      quantity: d.quantity,
      supports: d.supports,
      high_quality: d.highQuality,
      weight_per_item_g: quote.weight_per_item_g,
      total_weight_g: quote.total_weight_g,
      estimate_method: quote.method,
      price_breakdown: quote.lines,
      estimated_price: quote.total,
      customer_name: d.fullName,
      phone: normalizePhone(d.phone),
      whatsapp: d.whatsapp ? normalizePhone(d.whatsapp) : null,
      email: d.email || null,
      governorate: d.governorate || null,
      city: d.city || null,
      address: d.address || null,
      notes: d.notes || null,
      delivery_method: d.deliveryMethod,
      delivery_fee: quote.delivery_fee,
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await sb.from('orders').insert({ ...base, order_number: orderNumber() }).select('id, order_number').single();
      if (!error && data) {
        const { data: full } = await sb.from('orders').select('*').eq('id', data.id).single();
        if (full) await notifyNewOrder(full).catch((e) => console.error('[notify]', e));
        return json({ orderNumber: data.order_number });
      }
      if (error?.code === '23505' && error.message.includes('upload_id')) return bad('upload_used', 409);
      if (error?.code !== '23505') throw error;
    }
    return bad('server', 500);
  } catch (e) {
    if (e instanceof QuoteError) return bad(e.code, e.status);
    console.error('[order]', e);
    return bad('server', 500);
  }
}
