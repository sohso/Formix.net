import { adminClient } from '@/lib/supabase/admin';
import { contactSchema, normalizePhone } from '@/lib/schemas';
import { bad, fieldErrors, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';
import { notifyContact } from '@/lib/notify';

export async function POST(req: Request) {
  if (limited(req, 'contact', 5, 10 * 60_000)) return bad('rate', 429);
  const p = contactSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('validation', 400, { fields: fieldErrors(p.error.issues) });
  if (p.data.website) return json({ ok: true }); // honeypot: pretend success to bots
  const m = { name: p.data.name, phone: p.data.phone ? normalizePhone(p.data.phone) : '', email: p.data.email, message: p.data.message };
  try {
    const { error } = await adminClient().from('contact_messages').insert({ ...m, phone: m.phone || null, email: m.email || null });
    if (error) throw error;
    await notifyContact(m).catch(() => {});
    return json({ ok: true });
  } catch (e) {
    console.error('[contact]', e);
    return bad('server', 500);
  }
}
