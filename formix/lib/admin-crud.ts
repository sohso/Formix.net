import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

const prop = z.number().int().min(1).max(5);
const materialSchema = z.object({
  slug: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(60),
  description_en: z.string().max(1000),
  description_ar: z.string().max(1000),
  applications_en: z.string().max(500),
  applications_ar: z.string().max(500),
  properties: z.object({ strength: prop, flexibility: prop, heat: prop, ease: prop }),
  density: z.number().gt(0).lt(30),
  price_per_gram: z.number().min(0).max(100000),
  active: z.boolean(),
  sort_order: z.number().int().min(0).max(1000),
  color_ids: z.array(z.string().uuid()).max(200),
});
const colorSchema = z.object({
  name_en: z.string().trim().min(1).max(40),
  name_ar: z.string().trim().min(1).max(40),
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  active: z.boolean(),
  sort_order: z.number().int().min(0).max(1000),
});

export function parseResource(resource: string, body: unknown) {
  if (resource === 'materials') return materialSchema.safeParse(body).data ?? null;
  if (resource === 'colors') return colorSchema.safeParse(body).data ?? null;
  return null;
}

export async function saveResource(sb: SupabaseClient, resource: string, id: string | null, data: any): Promise<string> {
  if (resource === 'colors') {
    if (id) {
      const { error } = await sb.from('colors').update(data).eq('id', id);
      if (error) throw error;
      return id;
    }
    const { data: row, error } = await sb.from('colors').insert(data).select('id').single();
    if (error) throw error;
    return row.id;
  }
  const { color_ids, ...fields } = data as { color_ids: string[] };
  let mid = id;
  if (id) {
    const { error } = await sb.from('materials').update(fields).eq('id', id);
    if (error) throw error;
  } else {
    const { data: row, error } = await sb.from('materials').insert(fields).select('id').single();
    if (error) throw error;
    mid = row.id;
  }
  await sb.from('material_colors').delete().eq('material_id', mid!);
  if (color_ids.length) {
    const { error } = await sb.from('material_colors').insert(color_ids.map((color_id) => ({ material_id: mid!, color_id })));
    if (error) throw error;
  }
  return mid!;
}
