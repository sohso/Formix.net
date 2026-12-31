import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/admin';
import { BUCKET } from '@/lib/constants';
import { adminOr401, bad, json } from '@/lib/api';

// Authorized access to the private model: returns a 2-minute signed URL (JSON), or redirects to a download.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOr401();
  if (denied) return denied;
  const { id } = await params;
  const sb = adminClient();
  const { data: order } = await sb.from('orders').select('model_path,model_filename').eq('id', id).maybeSingle();
  if (!order) return bad('not_found', 404);
  const download = new URL(req.url).searchParams.get('download') === '1';
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(order.model_path, 120, download ? { download: order.model_filename } : undefined);
  if (error || !data) return bad('server', 500);
  return download ? NextResponse.redirect(data.signedUrl) : json({ url: data.signedUrl, filename: order.model_filename });
}
