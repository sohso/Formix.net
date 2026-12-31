import { authClient } from '@/lib/supabase/server';
import { json } from '@/lib/api';

export async function POST() {
  const sb = await authClient();
  await sb.auth.signOut();
  return json({ ok: true });
}
