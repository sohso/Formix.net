'use client';
import Link from 'next/link';
import { useI18n } from '@/components/LanguageProvider';
import { STATUSES, type Status } from '@/lib/constants';

export interface OrderRow {
  id: string; order_number: string; customer_name: string; phone: string; model_filename: string; material_name: string;
  color_name_en: string; color_name_ar: string; color_hex: string; total_weight_g: number; final_weight_g: number | null;
  estimated_price: number; final_price: number | null; status: Status; created_at: string;
}
export function StatusBadge({ s }: { s: Status }) {
  const { t } = useI18n();
  const tone = s === 'completed' ? 'bg-green-500/15 text-green-300' : s === 'cancelled' ? 'bg-red-500/15 text-red-300' : s === 'pending_review' ? 'bg-amber-500/15 text-amber-200' : 'bg-accent/15 text-accent';
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs ${tone}`}>{t.status[s]}</span>;
}

export function AdminDashboard({ orders, stats, messages, status, q }: {
  orders: OrderRow[]; stats: { total: number; pending: number; completed: number; revenue: number };
  messages: { id: string; name: string; phone: string | null; email: string | null; message: string; created_at: string }[]; status: string; q: string;
}) {
  const { t, lang, price, grams } = useI18n();
  const a = t.admin;
  const cards = [
    [a.stats.total, stats.total.toLocaleString('en-US')], [a.stats.pending, stats.pending.toLocaleString('en-US')],
    [a.stats.completed, stats.completed.toLocaleString('en-US')], [a.stats.revenue, price(stats.revenue)],
  ];
  const date = (d: string) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([k, v]) => (
          <div key={k} className="panel p-4"><p className="text-sm text-mist">{k}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{v}</p></div>
        ))}
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">{a.stats.recent}</h2>
          <form className="flex flex-wrap gap-2" method="get">
            <input name="q" defaultValue={q} placeholder={a.filters.search} className="input !w-64" />
            <select name="status" defaultValue={status} className="input !w-auto">
              <option value="">{a.filters.all}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
            </select>
            <button className="btn-secondary">{a.filters.apply}</button>
          </form>
        </div>
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="border-b border-ink-700 text-start text-mist">
              <tr>{[a.table.number, a.table.customer, a.table.phone, a.table.file, a.table.material, a.table.color, a.table.weight, a.table.price, a.table.date, a.table.status].map((h) => <th key={h} className="px-3 py-3 text-start font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={10} className="px-3 py-10 text-center text-mist">{a.table.empty}</td></tr>}
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-ink-800 transition-colors last:border-0 hover:bg-ink-800/60">
                  <td className="px-3 py-3"><Link href={`/admin/orders/${o.id}`} className="font-medium text-accent hover:text-accent-hover" dir="ltr">{o.order_number}</Link></td>
                  <td className="px-3 py-3">{o.customer_name}</td>
                  <td className="px-3 py-3 tabular-nums" dir="ltr">{o.phone}</td>
                  <td className="max-w-[180px] truncate px-3 py-3" dir="ltr" title={o.model_filename}>{o.model_filename}</td>
                  <td className="px-3 py-3">{o.material_name}</td>
                  <td className="px-3 py-3"><span className="inline-flex items-center gap-2"><i className="h-3 w-3 rounded-full border border-white/25" style={{ background: o.color_hex }} />{lang === 'ar' ? o.color_name_ar : o.color_name_en}</span></td>
                  <td className="px-3 py-3 tabular-nums">{grams(Number(o.final_weight_g ?? o.total_weight_g))}</td>
                  <td className="px-3 py-3 tabular-nums">{price(Number(o.final_price ?? o.estimated_price))}</td>
                  <td className="px-3 py-3 tabular-nums">{date(o.created_at)}</td>
                  <td className="px-3 py-3"><StatusBadge s={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">{a.messages.title}</h2>
        {messages.length === 0 ? <p className="text-mist">{a.messages.empty}</p> : (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className="panel p-4 text-sm">
                <p className="font-medium">{m.name} <span className="font-normal text-mist" dir="ltr">{[m.phone, m.email].filter(Boolean).join(' | ')}</span> <span className="text-xs text-ink-500">{date(m.created_at)}</span></p>
                <p className="mt-1 whitespace-pre-wrap text-mist">{m.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
