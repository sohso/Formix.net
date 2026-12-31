import { randomUUID } from 'crypto';
import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { ALLOWED_EXT, BUCKET, MAX_UPLOAD_BYTES } from '@/lib/constants';
import { bad, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';

const schema = z.object({ filename: z.string().min(1).max(200), size: z.number().int().positive() });

// Step 1 of upload: validate name/size, then hand the browser a one-time signed URL so the file goes
// straight to private storage (avoids serverless body-size limits).
export async function POST(req: Request) {
  if (limited(req, 'upload-init', 20)) return bad('rate', 429);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const ext = p.data.filename.split('.').pop()?.toLowerCase() ?? '';
  if (!(ALLOWED_EXT as readonly string[]).includes(ext)) return bad('type');
  if (p.data.size > MAX_UPLOAD_BYTES) return bad('size');

  try {
    const sb = adminClient();
    const id = randomUUID();
    const path = `uploads/${id}.${ext}`;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw error ?? new Error('no url');
    const name = p.data.filename.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120);
    const { error: e2 } = await sb.from('uploads').insert({ id, storage_path: path, original_name: name, ext, size_bytes: p.data.size, status: 'pending' });
    if (e2) throw e2;
    return json({ id, signedUrl: data.signedUrl });
  } catch (e) {
    console.error('[upload init]', e);
    return bad('server', 500);
  }
}
