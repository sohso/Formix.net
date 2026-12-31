import { authClient } from '@/lib/supabase/server';

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** Returns the signed-in user only if their email is on the ADMIN_EMAILS allowlist. */
export async function getAdminUser() {
  try {
    const sb = await authClient();
    const { data } = await sb.auth.getUser();
    const email = data.user?.email?.toLowerCase();
    if (!email || !adminEmails().includes(email)) return null;
    return data.user;
  } catch {
    return null;
  }
}
