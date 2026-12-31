import { adminClient } from '@/lib/supabase/admin';
import { adminOr401, bad, json } from '@/lib/api';
import { parseResource, saveResource } from '@/lib/admin-crud';

export async function POST(req: Request, { params }: { params: Promise<{ resource: string }> }) {
  const denied = await adminOr401();
  if (denied) return denied;
  const { resource } = await params;
  const body = await req.json().catch(() => null);
  const parsed = parseResource(resource, body);
  if (!parsed) return bad('invalid');
  try {
    const id = await saveResource(adminClient(), resource, null, parsed);
    return json({ id });
  } catch (e) {
    console.error('[admin create]', e);
    return bad('server', 500);
  }
}
