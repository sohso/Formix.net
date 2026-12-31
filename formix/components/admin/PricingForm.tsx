'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/components/LanguageProvider';
import { Field, Spinner } from '@/components/ui';
import { LAYER_HEIGHTS } from '@/lib/constants';
import type { Settings } from '@/lib/types';

const TOP = ['base_fee', 'processing_fee', 'support_fee', 'min_order', 'delivery_fee', 'high_quality_percent', 'discount_percent', 'bulk_discount_qty', 'bulk_discount_percent'] as const;
const EST = ['wall_count', 'line_width', 'top_bottom_layers', 'waste_factor', 'support_density', 'support_height_factor'] as const;

export function PricingForm({ initial }: { initial: Settings }) {
  const { t } = useI18n();
  const p = t.admin.pricing;
  const router = useRouter();
  const [top, setTop] = useState<Record<string, string>>(Object.fromEntries(TOP.map((k) => [k, String(initial[k])])));
  const [est, setEst] = useState<Record<string, string>>(Object.fromEntries(EST.map((k) => [k, String(initial.estimator[k])])));
  const [layers, setLayers] = useState<Record<string, string>>(Object.fromEntries(LAYER_HEIGHTS.map((h) => [String(h), String(initial.layer_multipliers[String(h)] ?? 1)])));
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const N = (s: string) => Number(s);

  async function save() {
    setState('saving');
    const body = {
      ...Object.fromEntries(TOP.map((k) => [k, N(top[k])])),
      layer_multipliers: Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, N(v)])),
      estimator: Object.fromEntries(EST.map((k) => [k, N(est[k])])),
    };
    const r = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    setState(r?.ok ? 'saved' : 'error');
    if (r?.ok) router.refresh();
  }
  const input = (v: string, on: (s: string) => void) => <input className="input" dir="ltr" inputMode="decimal" value={v} onChange={(e) => on(e.target.value)} />;
  return (
    <div className="max-w-3xl space-y-8">
      <div><h1 className="text-2xl font-semibold">{p.title}</h1><p className="mt-1 text-mist">{p.sub}</p></div>
      <p className="panel p-4 text-sm leading-relaxed text-mist">{p.formula}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOP.map((k) => <Field key={k} label={p[k]}>{input(top[k], (s) => setTop({ ...top, [k]: s }))}</Field>)}
      </div>
      <section>
        <h2 className="mb-3 font-medium">{p.layers}</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {LAYER_HEIGHTS.map((h) => <Field key={h} label={`${h.toFixed(2)} mm`}>{input(layers[String(h)], (s) => setLayers({ ...layers, [String(h)]: s }))}</Field>)}
        </div>
      </section>
      <section>
        <h2 className="mb-3 font-medium">{p.estimator}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {EST.map((k) => <Field key={k} label={p[k]}>{input(est[k], (s) => setEst({ ...est, [k]: s }))}</Field>)}
        </div>
      </section>
      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={state === 'saving'}>{state === 'saving' && <Spinner />} {t.admin.order.save}</button>
        {state === 'saved' && <span role="status" className="text-sm text-green-400">{t.admin.order.saved}</span>}
        {state === 'error' && <span role="alert" className="text-sm text-red-400">{t.admin.catalog.error}</span>}
      </div>
    </div>
  );
}
