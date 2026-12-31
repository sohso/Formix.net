import { adminClient } from '@/lib/supabase/admin';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { STATUSES } from '@/lib/constants';

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const sb = adminClient();

  let q = sb.from('orders').select('id,order_number,customer_name,phone,model_filename,material_name,color_name_en,color_name_ar,color_hex,total_weight_g,final_weight_g,estimated_price,final_price,status,created_at').order('created_at', { ascending: false }).limit(200);
  if (sp.status && (STATUSES as readonly string[]).includes(sp.status)) q = q.eq('status', sp.status);
  if (sp.q) {
    const s = sp.q.replace(/[%,()]/g, '').trim();
    if (s) q = q.or(`order_number.ilike.%${s}%,customer_name.ilike.%${s}%,phone.ilike.%${s}%`);
  }
  const [{ data: orders }, { data: all }, { data: messages }] = await Promise.all([
    q,
    sb.from('orders').select('status,estimated_price,final_price'),
    sb.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(10),
  ]);
  const rows = all ?? [];
  const stats = {
    total: rows.length,
    pending: rows.filter((r) => r.status === 'pending_review').length,
    completed: rows.filter((r) => r.status === 'completed').length,
    revenue: rows.filter((r) => r.status === 'completed').reduce((a, r) => a + Number(r.final_price ?? r.estimated_price), 0),
  };
  return <AdminDashboard orders={orders ?? []} stats={stats} messages={messages ?? []} status={sp.status ?? ''} q={sp.q ?? ''} />;
}
