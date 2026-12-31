// Weight estimation. The interface is stable so the implementation can be swapped for a real slicer.
//
//  1. If SLICER_API_URL is set, we ask the slicer microservice (PrusaSlicer/OrcaSlicer CLI wrapper, see README).
//  2. Otherwise (or if the slicer fails) we use "geometry-v1": a physically-motivated estimate computed
//     from the real mesh volume, surface area, footprint and overhang area. It is NOT a slicer result.
import type { Metrics, Settings } from '@/lib/types';

export interface EstimateInput {
  metrics: Metrics;
  layerHeight: number;
  infill: number; // percent
  supports: boolean;
  highQuality: boolean;
  density: number; // g/cm3
  fileUrl?: string; // short-lived signed URL, only used by an external slicer
}
export interface Estimate {
  grams: number;
  method: 'slicer' | 'geometry-v1';
  printTimeMin?: number;
}

export function geometryEstimate(i: EstimateInput, p: Settings['estimator']): Estimate {
  const m = i.metrics;
  const walls = p.wall_count + (i.highQuality ? 1 : 0);
  const skinLayers = p.top_bottom_layers + (i.highQuality ? 1 : 0);
  const V = m.volume_mm3;

  const shell = Math.min(V, m.surface_area_mm2 * walls * p.line_width); // perimeters
  const skin = Math.min(V - shell, m.projected_area_mm2 * 2 * skinLayers * i.layerHeight); // top + bottom layers
  const interior = Math.max(0, V - shell - skin) * (i.infill / 100); // sparse infill
  const support = i.supports ? m.overhang_area_mm2 * (m.size[2] * p.support_height_factor) * p.support_density : 0;

  const mm3 = shell + skin + interior + support;
  const grams = (mm3 / 1000) * i.density * p.waste_factor;
  return { grams: Math.max(0.1, Math.round(grams * 10) / 10), method: 'geometry-v1' };
}

async function slicerEstimate(i: EstimateInput): Promise<Estimate | null> {
  const url = process.env.SLICER_API_URL;
  if (!url || !i.fileUrl) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.SLICER_API_KEY ? { Authorization: `Bearer ${process.env.SLICER_API_KEY}` } : {}) },
      body: JSON.stringify({
        file_url: i.fileUrl,
        layer_height: i.layerHeight,
        infill_percent: i.infill,
        supports: i.supports,
        high_quality: i.highQuality,
        filament_density: i.density,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { weight_g?: number; print_time_min?: number };
    if (typeof j.weight_g !== 'number' || !(j.weight_g > 0)) return null;
    return { grams: Math.round(j.weight_g * 10) / 10, method: 'slicer', printTimeMin: j.print_time_min };
  } catch {
    return null;
  }
}

export async function estimateWeight(i: EstimateInput, p: Settings['estimator']): Promise<Estimate> {
  return (await slicerEstimate(i)) ?? geometryEstimate(i, p);
}
