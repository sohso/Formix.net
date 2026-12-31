import { adminClient } from '@/lib/supabase/admin';
import { adminOr401, bad, json } from '@/lib/api';
import { parseResource, saveResource } from '@/lib/admin-crud';

export async function PATCH(req: Request, { params }: { params: Promise<{ resource: string; id: string }> }) {
  const denied = await adminOr401();
  if (denied) return denied;
  const { resource, id } = await params;
  const parsed = parseResource(resource, await req.json().catch(() => null));
  if (!parsed) return bad('invalid');
  try {
    await saveResource(adminClient(), resource, id, parsed);
    return json({ ok: true });
  } catch (e) {
    console.error('[admin update]', e);
    return bad('server', 500);
  }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ resource: string; id: string }> }) {
  const denied = await adminOr401();
  if (denied) return denied;
  const { resource, id } = await params;
  if (resource !== 'materials' && resource !== 'colors') return bad('invalid');
  const { error } = await adminClient().from(resource).delete().eq('id', id);
  if (error) return bad('server', 500);
  return json({ ok: true });
}
