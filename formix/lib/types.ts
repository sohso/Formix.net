export interface Material {
  id: string;
  slug: string;
  name: string;
  description_en: string;
  description_ar: string;
  applications_en: string;
  applications_ar: string;
  properties: { strength: number; flexibility: number; heat: number; ease: number };
  density: number;
  price_per_gram: number;
  active: boolean;
  sort_order: number;
}
export interface Color {
  id: string;
  name_en: string;
  name_ar: string;
  hex: string;
  active: boolean;
  sort_order: number;
}
export type CatalogMaterial = Material & { colors: Color[] };

export interface Settings {
  base_fee: number;
  processing_fee: number;
  support_fee: number;
  min_order: number;
  delivery_fee: number;
  high_quality_percent: number;
  layer_multipliers: Record<string, number>;
  discount_percent: number;
  bulk_discount_qty: number;
  bulk_discount_percent: number;
  estimator: {
    wall_count: number;
    line_width: number;
    top_bottom_layers: number;
    waste_factor: number;
    support_density: number;
    support_height_factor: number;
  };
}

export interface Metrics {
  triangles: number;
  size: [number, number, number]; // mm
  volume_mm3: number;
  surface_area_mm2: number;
  projected_area_mm2: number; // footprint seen from above
  overhang_area_mm2: number; // projected area of faces needing support
  warnings: string[];
}

export interface PriceLine {
  key: 'printing' | 'base_fee' | 'processing_fee' | 'support_fee' | 'discount' | 'minimum' | 'delivery';
  amount: number;
}
export interface QuoteResult {
  weight_per_item_g: number;
  total_weight_g: number;
  method: string;
  lines: PriceLine[];
  total: number;
  delivery_fee: number;
}
