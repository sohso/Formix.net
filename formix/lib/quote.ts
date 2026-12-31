import { adminClient } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { estimateWeight } from '@/lib/estimator';
import { computePrice } from '@/lib/pricing';
import { BUCKET } from '@/lib/constants';
import type { Color, Material, Metrics, QuoteResult } from '@/lib/types';

export class QuoteError extends Error {
  constructor(public code: string, public status = 400) {
    super(code);
  }
}

export interface QuoteInput {
  uploadId: string;
  materialId: string;
  colorId: string;
  layerHeight: number;
  infill: number;
  quantity: number;
  supports: boolean;
  highQuality: boolean;
  deliveryMethod: 'pickup' | 'delivery';
}

/** Single source of truth for weight + price. Used by /api/quote and /api/orders. Never trusts browser numbers. */
export async function buildQuote(input: QuoteInput) {
  const sb = adminClient();
  const [{ data: upload }, { data: material }, { data: color }, { data: link }, settings] = await Promise.all([
    sb.from('uploads').select('*').eq('id', input.uploadId).maybeSingle(),
    sb.from('materials').select('*').eq('id', input.materialId).maybeSingle(),
    sb.from('colors').select('*').eq('id', input.colorId).maybeSingle(),
    sb.from('material_colors').select('material_id').eq('material_id', input.materialId).eq('color_id', input.colorId).maybeSingle(),
    getSettings(),
  ]);
  if (!upload || upload.status !== 'ready' || !upload.metrics) throw new QuoteError('upload_not_ready', 404);
  const mat = material as Material | null;
  const col = color as Color | null;
  if (!mat?.active || !col?.active || !link) throw new QuoteError('option_unavailable');

  let fileUrl: string | undefined;
  if (process.env.SLICER_API_URL) {
    const { data } = await sb.storage.from(BUCKET).createSignedUrl(upload.storage_path, 300);
    fileUrl = data?.signedUrl;
  }
  const est = await estimateWeight(
    {
      metrics: upload.metrics as Metrics,
      layerHeight: input.layerHeight,
      infill: input.infill,
      supports: input.supports,
      highQuality: input.highQuality,
      density: Number(mat.density),
      fileUrl,
    },
    settings.estimator,
  );
  const price = computePrice(
    {
      gramsPerItem: est.grams,
      quantity: input.quantity,
      pricePerGram: Number(mat.price_per_gram),
      layerHeight: input.layerHeight,
      supports: input.supports,
      highQuality: input.highQuality,
      delivery: input.deliveryMethod === 'delivery',
    },
    settings,
  );
  const quote: QuoteResult = {
    weight_per_item_g: est.grams,
    total_weight_g: Math.round(est.grams * input.quantity * 10) / 10,
    method: est.method,
    lines: price.lines,
    total: price.total,
    delivery_fee: price.delivery_fee,
  };
  return { quote, upload, material: mat, color: col };
}
