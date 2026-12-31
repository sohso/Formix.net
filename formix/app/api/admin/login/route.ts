import { z } from 'zod';
import { authClient } from '@/lib/supabase/server';
import { adminEmails } from '@/lib/auth';
import { bad, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';

export async function POST(req: Request) {
  if (limited(req, 'login', 8, 10 * 60_000)) return bad('rate', 429);
  const p = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid_credentials', 401);
  const sb = await authClient();
  const { data, error } = await sb.auth.signInWithPassword(p.data);
  if (error || !data.user?.email || !adminEmails().includes(data.user.email.toLowerCase())) {
    await sb.auth.signOut();
    return bad('invalid_credentials', 401);
  }
  return json({ ok: true });
}
