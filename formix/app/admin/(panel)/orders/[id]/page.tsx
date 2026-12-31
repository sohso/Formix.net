import { notFound } from 'next/navigation';
import { adminClient } from '@/lib/supabase/admin';
import { AdminOrderEditor } from '@/components/admin/AdminOrderEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await adminClient().from('orders').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  return <AdminOrderEditor order={data} />;
}
