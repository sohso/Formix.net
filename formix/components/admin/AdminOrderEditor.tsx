'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';
import { Viewer3D } from '@/components/Viewer3D';
import { Field, Spinner } from '@/components/ui';
import { StatusBadge } from '@/components/admin/AdminDashboard';
import { STATUSES, type Status } from '@/lib/constants';
import { parseModel } from '@/lib/mesh';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function AdminOrderEditor({ order }: { order: any }) {
  const { t, lang, price, grams } = useI18n();
  const a = t.admin.order;
  const router = useRouter();
  const [status, setStatus] = useState<Status>(order.status);
  const [finalPrice, setFinalPrice] = useState(order.final_price != null ? String(order.final_price) : '');
  const [finalWeight, setFinalWeight] = useState(order.final_weight_g != null ? String(order.final_weight_g) : '');
  const [internal, setInternal] = useState(order.internal_notes ?? '');
  const [customer, setCustomer] = useState(order.customer_notes ?? '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<'saved' | 'error' | null>(null);
  const [positions, setPositions] = useState<Float32Array | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch(`/api/admin/orders/${order.id}/model`);
        const { url, filename } = await r.json();
        const buf = await (await fetch(url)).arrayBuffer();
        const pos = parseModel(String(filename).split('.').pop() ?? '', buf);
        if (alive) setPositions(pos);
      } catch { /* viewer stays empty; download still works */ } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [order.id]);

  async function save() {
    setSaving(true); setMsg(null);
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    const r = await fetch(`/api/admin/orders/${order.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, final_price: num(finalPrice), final_weight_g: num(finalWeight), internal_notes: internal, customer_notes: customer }),
    }).catch(() => null);
    setMsg(r?.ok ? 'saved' : 'error');
    if (r?.ok) router.refresh();
    setSaving(false);
  }
  const KV = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div className="flex justify-between gap-4"><dt className="text-mist">{k}</dt><dd className="text-end">{v}</dd></div>
  );
  const colorName = lang === 'ar' ? order.color_name_ar : order.color_name_en;
  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-mist hover:text-white">{a.back}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tabular-nums" dir="ltr">{order.order_number}</h1>
        <StatusBadge s={order.status} />
        <span className="text-sm text-mist tabular-nums">{new Date(order.created_at).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB')}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="relative">
            <Viewer3D positions={positions} color={order.color_hex} className="h-[360px]" />
            {loading && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-mist"><Spinner /> {t.viewer.loading}</p>}
          </div>
          <a className="btn-secondary w-full" href={`/api/admin/orders/${order.id}/model?download=1`}><Download size={16} /> {a.download}</a>
          <section className="panel p-4">
            <h2 className="mb-3 font-medium">{a.config}</h2>
            <dl className="space-y-2 text-sm">
              <KV k={t.order.upload.title} v={<span dir="ltr" className="break-all">{order.model_filename}</span>} />
              <KV k={t.order.quote.material} v={order.material_name} />
              <KV k={t.order.quote.color} v={<span className="inline-flex items-center gap-2"><i className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ background: order.color_hex }} />{colorName}</span>} />
              <KV k={t.order.review.layer} v={<span dir="ltr">{Number(order.layer_height).toFixed(2)} mm</span>} />
              <KV k={t.order.review.infill} v={`${order.infill}%`} />
              <KV k={t.order.quote.quantity} v={order.quantity} />
              <KV k={t.order.config.supports} v={order.supports ? '✓' : '-'} />
              <KV k={t.order.config.hq} v={order.high_quality ? '✓' : '-'} />
              <KV k={a.estWeight} v={`${grams(Number(order.total_weight_g))} (${grams(Number(order.weight_per_item_g))} × ${order.quantity})`} />
              <KV k={a.method} v={order.estimate_method} />
              <KV k={a.estPrice} v={price(Number(order.estimated_price))} />
            </dl>
            <h3 className="mb-2 mt-4 text-sm font-medium">{a.breakdown}</h3>
            <dl className="space-y-1 text-sm text-mist">
              {(order.price_breakdown as { key: keyof typeof t.order.quote.lines; amount: number }[]).map((l) => <KV key={l.key} k={t.order.quote.lines[l.key]} v={price(l.amount)} />)}
            </dl>
          </section>
        </div>

        <div className="space-y-4">
          <section className="panel p-4">
            <h2 className="mb-3 font-medium">{a.customer}</h2>
            <dl className="space-y-2 text-sm">
              <KV k={t.order.details.fullName} v={order.customer_name} />
              <KV k={t.order.details.phone} v={<a className="text-accent" dir="ltr" href={`tel:${order.phone}`}>{order.phone}</a>} />
              {order.whatsapp && <KV k={a.whatsapp} v={<a className="text-accent" dir="ltr" href={`https://wa.me/2${order.whatsapp.replace(/^0/, '')}`} target="_blank" rel="noopener noreferrer">{order.whatsapp}</a>} />}
              {order.email && <KV k={a.email} v={<span dir="ltr">{order.email}</span>} />}
              <KV k={a.delivery} v={`${t.order.details[order.delivery_method as 'pickup' | 'delivery']}${order.delivery_fee > 0 ? ` (${price(Number(order.delivery_fee))})` : ''}`} />
              {order.delivery_method === 'delivery' && <KV k={a.address} v={`${order.governorate}, ${order.city}, ${order.address}`} />}
              {order.notes && <KV k={a.notes} v={<span className="whitespace-pre-wrap">{order.notes}</span>} />}
            </dl>
          </section>

          <section className="panel space-y-4 p-4">
            <h2 className="font-medium">{a.manage}</h2>
            <Field label={a.status}>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
                {STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
              </select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={a.finalPrice} hint={`${a.estPrice}: ${price(Number(order.estimated_price))}`}><input className="input" dir="ltr" inputMode="decimal" value={finalPrice} onChange={(e) => setFinalPrice(e.target.value)} /></Field>
              <Field label={a.finalWeight} hint={`${a.estWeight}: ${grams(Number(order.total_weight_g))}`}><input className="input" dir="ltr" inputMode="decimal" value={finalWeight} onChange={(e) => setFinalWeight(e.target.value)} /></Field>
            </div>
            <Field label={a.internal}><textarea className="input" value={internal} onChange={(e) => setInternal(e.target.value)} /></Field>
            <Field label={a.customerNote}><textarea className="input" value={customer} onChange={(e) => setCustomer(e.target.value)} /></Field>
            <div className="flex items-center gap-3">
              <button className="btn-primary" onClick={save} disabled={saving}>{saving && <Spinner />} {a.save}</button>
              {msg === 'saved' && <span role="status" className="text-sm text-green-400">{a.saved}</span>}
              {msg === 'error' && <span role="alert" className="text-sm text-red-400">{a.error}</span>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
