export const LAYER_HEIGHTS = [0.12, 0.16, 0.2, 0.28] as const;
export const INFILLS = [10, 15, 20, 30, 50, 100] as const;
export const MAX_QTY = 500;
export const ALLOWED_EXT = ['stl', '3mf', 'obj'] as const;
export const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 50) || 50;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const BUCKET = 'models';

export const STATUSES = [
  'pending_review',
  'awaiting_confirmation',
  'confirmed',
  'printing',
  'ready_for_pickup',
  'out_for_delivery',
  'completed',
  'cancelled',
] as const;
export type Status = (typeof STATUSES)[number];
