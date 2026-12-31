import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { BUCKET, MAX_UPLOAD_BYTES } from '@/lib/constants';
import { bad, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';
import { computeMetrics, parseModel } from '@/lib/mesh';

// Step 2: server downloads what was uploaded, validates it by actually parsing it, and measures it.
export async function POST(req: Request) {
  if (limited(req, 'upload-complete', 20)) return bad('rate', 429);

  const p = z.object({ id: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');

  const sb = adminClient();

  const { data: row, error: dbError } = await sb
    .from('uploads')
    .select('*')
    .eq('id', p.data.id)
    .maybeSingle();

  if (dbError) {
    console.error('[upload complete] Database lookup failed:', dbError);
    return bad('database_error', 500);
  }

  if (!row) {
    console.error('[upload complete] No upload found for ID:', p.data.id);
    return bad('not_found', 404);
  }

  if (row.status === 'ready') return json({ id: row.id, metrics: row.metrics });

  const reject = async (code: string) => {
    await sb.storage.from(BUCKET).remove([row.storage_path]);
    await sb.from('uploads').delete().eq('id', row.id);
    return bad(code, 422);
  };

  try {
    const { data: blob, error } = await sb.storage.from(BUCKET).download(row.storage_path);
    if (error || !blob) return bad('upload', 400);
    if (blob.size > MAX_UPLOAD_BYTES) return reject('size');
    if (blob.size === 0) return reject('empty');

    const metrics = computeMetrics(parseModel(row.ext, await blob.arrayBuffer()));

    await sb
      .from('uploads')
      .update({ status: 'ready', metrics, size_bytes: blob.size })
      .eq('id', row.id);

    return json({ id: row.id, metrics });
  } catch (e) {
    console.error('[upload complete]', e);
    return reject('invalid');
  }
}
