import { CatalogManager } from '@/components/admin/CatalogManager';
import { getCatalog } from '@/lib/catalog';
import { adminClient } from '@/lib/supabase/admin';
import type { Color } from '@/lib/types';

export default async function Page() {
  const [materials, { data: colors }] = await Promise.all([getCatalog(true), adminClient().from('colors').select('*').order('sort_order')]);
  return <CatalogManager materials={materials} colors={(colors ?? []) as Color[]} />;
}
