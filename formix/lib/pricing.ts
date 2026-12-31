import type { PriceLine, Settings } from '@/lib/types';

export interface PriceInput {
  gramsPerItem: number;
  quantity: number;
  pricePerGram: number;
  layerHeight: number;
  supports: boolean;
  highQuality: boolean;
  delivery: boolean;
}

/** Pure function. All numbers come from the database (materials + settings); nothing is hardcoded in the UI. */
export function computePrice(i: PriceInput, s: Settings): { lines: PriceLine[]; total: number; delivery_fee: number } {
  const layerMult = s.layer_multipliers[String(i.layerHeight)] ?? 1;
  const hqMult = i.highQuality ? 1 + s.high_quality_percent / 100 : 1;
  const printing = i.gramsPerItem * i.quantity * i.pricePerGram * layerMult * hqMult;
  const supportFee = i.supports ? s.support_fee : 0;
  const subtotal = printing + s.base_fee + s.processing_fee + supportFee;
  const pct = s.discount_percent + (i.quantity >= s.bulk_discount_qty ? s.bulk_discount_percent : 0);
  const discount = (subtotal * Math.min(pct, 100)) / 100;
  const afterDiscount = subtotal - discount;
  const minimum = Math.max(0, s.min_order - afterDiscount);
  const delivery = i.delivery ? s.delivery_fee : 0;

  const r = Math.round;
  const lines: PriceLine[] = [
    { key: 'printing', amount: r(printing) },
    { key: 'base_fee', amount: r(s.base_fee) },
    { key: 'processing_fee', amount: r(s.processing_fee) },
    { key: 'support_fee', amount: r(supportFee) },
    { key: 'discount', amount: -r(discount) },
    { key: 'minimum', amount: r(minimum) },
    { key: 'delivery', amount: r(delivery) },
  ];
  const shown = lines.filter((l) => l.amount !== 0 || l.key === 'printing');
  return { lines: shown, total: shown.reduce((a, l) => a + l.amount, 0), delivery_fee: r(delivery) };
}
