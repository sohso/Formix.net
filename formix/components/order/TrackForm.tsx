'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useI18n } from '@/components/LanguageProvider';
import { Field, Spinner } from '@/components/ui';
import type { Status } from '@/lib/constants';

interface Result {
  order_number: string; status: Status; created_at: string; model_filename: string; material_name: string; color_name_en: string;
  color_name_ar: string; color_hex: string; quantity: number; estimated_price: number; final_price: number | null; customer_notes: string;
}

function Form() {
  const { t, lang, price } = useI18n();
  const sp = useSearchParams();
  const [n, setN] = useState(sp.get('n') ?? '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(null); setRes(null);
    try {
      const r = await fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNumber: n, phone }) });
      const j = await r.json();
      if (r.ok) setRes(j);
      else setErr(r.status === 429 ? t.order.errors.rate : t.track.notFound);
    } catch { setErr(t.order.errors.server); } finally { setLoading(false); }
  }
  return (
    <div className="container-x py-12">
      <div className="mx-auto max-w-lg">
        <h1 className="text-3xl font-semibold tracking-tight">{t.track.title}</h1>
        <p className="mt-2 text-mist">{t.track.sub}</p>
        <form onSubmit={go} className="mt-8 space-y-4">
          <Field label={t.track.orderNumber}><input className="input uppercase" dir="ltr" placeholder="FMX-XXXXXX" value={n} onChange={(e) => setN(e.target.value)} required /></Field>
          <Field label={t.track.phone}><input className="input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /></Field>
          <button className="btn-primary" disabled={loading}>{loading && <Spinner />} {t.track.submit}</button>
        </form>
        {err && <p role="alert" className="mt-4 text-sm text-red-400">{err}</p>}
        {res && (
          <div className="panel mt-8 space-y-3 p-5 text-sm" aria-live="polite">
            <div className="flex items-center justify-between"><span className="font-semibold tabular-nums" dir="ltr">{res.order_number}</span>
              <span className="rounded bg-accent/15 px-2.5 py-1 text-accent">{t.status[res.status]}</span></div>
            <dl className="space-y-2 text-mist">
              <div className="flex justify-between gap-4"><dt>{t.track.item}</dt><dd className="text-end text-white"><span dir="ltr" className="break-all">{res.model_filename}</span>, {res.material_name}, {lang === 'ar' ? res.color_name_ar : res.color_name_en} × {res.quantity}</dd></div>
              <div className="flex justify-between gap-4"><dt>{t.track.price} ({res.final_price != null ? t.track.final : t.track.estimated})</dt><dd className="text-white tabular-nums">{price(res.final_price ?? res.estimated_price)}</dd></div>
              <div className="flex justify-between gap-4"><dt>{t.track.placed}</dt><dd className="text-white tabular-nums">{new Date(res.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB')}</dd></div>
            </dl>
            {res.customer_notes && <div className="rounded-md border border-ink-600 p-3"><p className="mb-1 text-xs text-mist">{t.track.message}</p><p className="whitespace-pre-wrap">{res.customer_notes}</p></div>}
          </div>
        )}
      </div>
    </div>
  );
}
export function TrackForm() {
  return <Suspense><Form /></Suspense>;
}
