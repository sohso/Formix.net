import { adminClient } from '@/lib/supabase/admin';
import type { CatalogMaterial, Color, Material } from '@/lib/types';

/** Active materials with their active colors. Returns [] if the database is not configured yet. */
export async function getCatalog(includeInactive = false): Promise<CatalogMaterial[]> {
  try {
    const sb = adminClient();
    let mq = sb.from('materials').select('*').order('sort_order');
    let cq = sb.from('colors').select('*').order('sort_order');
    if (!includeInactive) {
      mq = mq.eq('active', true);
      cq = cq.eq('active', true);
    }
    const [{ data: mats }, { data: cols }, { data: links }] = await Promise.all([mq, cq, sb.from('material_colors').select('*')]);
    const colorMap = new Map((cols as Color[] | null)?.map((c) => [c.id, c]) ?? []);
    return ((mats as Material[] | null) ?? []).map((m) => ({
      ...m,
      density: Number(m.density),
      price_per_gram: Number(m.price_per_gram),
      colors: (links ?? [])
        .filter((l: { material_id: string }) => l.material_id === m.id)
        .map((l: { color_id: string }) => colorMap.get(l.color_id))
        .filter((c): c is Color => !!c)
        .sort((a, b) => a.sort_order - b.sort_order),
    }));
  } catch {
    return [];
  }
}
