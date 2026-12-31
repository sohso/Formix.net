import { adminClient } from '@/lib/supabase/admin';
import type { Settings } from '@/lib/types';

export const DEFAULT_SETTINGS: Settings = {
  base_fee: 30,
  processing_fee: 0,
  support_fee: 20,
  min_order: 80,
  delivery_fee: 60,
  high_quality_percent: 25,
  layer_multipliers: { '0.12': 1.3, '0.16': 1.15, '0.2': 1, '0.28': 0.95 },
  discount_percent: 0,
  bulk_discount_qty: 10,
  bulk_discount_percent: 0,
  estimator: { wall_count: 3, line_width: 0.45, top_bottom_layers: 4, waste_factor: 1.05, support_density: 0.15, support_height_factor: 0.25 },
};

export async function getSettings(): Promise<Settings> {
  const { data } = await adminClient().from('settings').select('data').eq('id', 1).maybeSingle();
  const d = (data?.data ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...d,
    layer_multipliers: { ...DEFAULT_SETTINGS.layer_multipliers, ...(d.layer_multipliers ?? {}) },
    estimator: { ...DEFAULT_SETTINGS.estimator, ...(d.estimator ?? {}) },
  };
}
