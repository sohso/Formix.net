'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';
import { Field, Spinner } from '@/components/ui';
import type { CatalogMaterial, Color } from '@/lib/types';

type MatDraft = Omit<CatalogMaterial, 'id' | 'colors'> & { id?: string; color_ids: string[] };

async function send(method: string, url: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  return !!r?.ok;
}
const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? 0 : Number(s));

function MaterialCard({ m, colors }: { m: MatDraft; colors: Color[] }) {
  const { t, lang } = useI18n();
  const c = t.admin.catalog;
  const router = useRouter();
  const [d, setD] = useState(m);
  const [price, setPrice] = useState(String(m.price_per_gram));
  const [density, setDensity] = useState(String(m.density));
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const set = <K extends keyof MatDraft>(k: K, v: MatDraft[K]) => setD((s) => ({ ...s, [k]: v }));

  async function save() {
    setState('saving');
    const { id, ...rest } = d;
    const ok = await send(id ? 'PATCH' : 'POST', id ? `/api/admin/materials/${id}` : '/api/admin/materials', { ...rest, price_per_gram: num(price), density: num(density) });
    setState(ok ? 'saved' : 'error');
    if (ok) router.refresh();
  }
  async function del() {
    if (!d.id || !confirm(c.confirmDelete)) return;
    if (await send('DELETE', `/api/admin/materials/${d.id}`)) router.refresh();
  }
  return (
    <div className="panel space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={c.name}><input className="input" dir="ltr" value={d.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label={c.slug}><input className="input" dir="ltr" value={d.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} /></Field>
        <label className="flex items-end gap-2 pb-3"><input type="checkbox" className="h-5 w-5 accent-[#3D6DFF]" checked={d.active} onChange={(e) => set('active', e.target.checked)} /> <span className="text-sm">{c.active}</span></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={c.price}><input className="input" dir="ltr" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label={c.density}><input className="input" dir="ltr" inputMode="decimal" value={density} onChange={(e) => setDensity(e.target.value)} /></Field>
        <Field label={c.sort}><input className="input" dir="ltr" inputMode="numeric" value={d.sort_order} onChange={(e) => set('sort_order', Math.round(num(e.target.value)))} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={c.descEn}><textarea className="input" dir="ltr" value={d.description_en} onChange={(e) => set('description_en', e.target.value)} /></Field>
        <Field label={c.descAr}><textarea className="input" dir="rtl" value={d.description_ar} onChange={(e) => set('description_ar', e.target.value)} /></Field>
        <Field label={c.appEn}><input className="input" dir="ltr" value={d.applications_en} onChange={(e) => set('applications_en', e.target.value)} /></Field>
        <Field label={c.appAr}><input className="input" dir="rtl" value={d.applications_ar} onChange={(e) => set('applications_ar', e.target.value)} /></Field>
      </div>
      <div>
        <span className="label">{c.props}</span>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['strength', 'flexibility', 'heat', 'ease'] as const).map((k) => (
            <label key={k} className="text-sm text-mist">{t.materials.props[k]}
              <input type="number" min={1} max={5} className="input mt-1" dir="ltr" value={d.properties[k]} onChange={(e) => set('properties', { ...d.properties, [k]: Math.min(5, Math.max(1, Math.round(num(e.target.value)) || 1)) })} />
            </label>
          ))}
        </div>
      </div>
      <div>
        <span className="label">{c.colorsFor}</span>
        <div className="flex flex-wrap gap-2">
          {colors.map((col) => {
            const on = d.color_ids.includes(col.id);
            return (
              <button key={col.id} type="button" role="checkbox" aria-checked={on} onClick={() => set('color_ids', on ? d.color_ids.filter((x) => x !== col.id) : [...d.color_ids, col.id])} className="chip gap-2" style={{ opacity: col.active ? 1 : 0.5 }}>
                <i className="h-4 w-4 rounded-full border border-white/25" style={{ background: col.hex }} />{lang === 'ar' ? col.name_ar : col.name_en}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={state === 'saving'}>{state === 'saving' && <Spinner />} {c.save}</button>
        {d.id && <button className="btn-secondary !border-red-500/40 text-red-300" onClick={del}>{c.delete}</button>}
        {state === 'saved' && <span role="status" className="text-sm text-green-400">{c.saved}</span>}
        {state === 'error' && <span role="alert" className="text-sm text-red-400">{c.error}</span>}
      </div>
    </div>
  );
}

type ColorDraft = Omit<Color, 'id'> & { id?: string };
function ColorRow({ col }: { col: ColorDraft }) {
  const { t } = useI18n();
  const c = t.admin.catalog;
  const router = useRouter();
  const [d, setD] = useState(col);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  async function save() {
    setState('saving');
    const { id, ...rest } = d;
    const ok = await send(id ? 'PATCH' : 'POST', id ? `/api/admin/colors/${id}` : '/api/admin/colors', rest);
    setState(ok ? 'saved' : 'error');
    if (ok) router.refresh();
  }
  async function del() {
    if (!d.id || !confirm(c.confirmDelete)) return;
    if (await send('DELETE', `/api/admin/colors/${d.id}`)) router.refresh();
  }
  return (
    <div className="panel grid items-end gap-3 p-4 sm:grid-cols-[auto_1fr_1fr_90px_auto]">
      <Field label={c.hex}><input type="color" className="h-11 w-14 cursor-pointer rounded-md border border-ink-600 bg-ink-900 p-1" value={d.hex} onChange={(e) => setD({ ...d, hex: e.target.value.toUpperCase() })} /></Field>
      <Field label={c.nameEn}><input className="input" dir="ltr" value={d.name_en} onChange={(e) => setD({ ...d, name_en: e.target.value })} /></Field>
      <Field label={c.nameAr}><input className="input" dir="rtl" value={d.name_ar} onChange={(e) => setD({ ...d, name_ar: e.target.value })} /></Field>
      <Field label={c.sort}><input className="input" dir="ltr" inputMode="numeric" value={d.sort_order} onChange={(e) => setD({ ...d, sort_order: Math.round(num(e.target.value)) })} /></Field>
      <div className="flex flex-wrap items-center gap-2 pb-0.5">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[#3D6DFF]" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} />{c.active}</label>
        <button className="btn-primary !min-h-[40px]" onClick={save} disabled={state === 'saving'}>{c.save}</button>
        {d.id && <button className="btn-ghost !min-h-[40px] text-red-300" onClick={del}>{c.delete}</button>}
        {state === 'saved' && <span className="text-xs text-green-400">{c.saved}</span>}
        {state === 'error' && <span className="text-xs text-red-400">{c.error}</span>}
      </div>
    </div>
  );
}

export function CatalogManager({ materials, colors }: { materials: CatalogMaterial[]; colors: Color[] }) {
  const { t } = useI18n();
  const c = t.admin.catalog;
  const [newMat, setNewMat] = useState(false);
  const [newCol, setNewCol] = useState(false);
  const blankMat: MatDraft = { slug: '', name: '', description_en: '', description_ar: '', applications_en: '', applications_ar: '', properties: { strength: 3, flexibility: 1, heat: 1, ease: 3 }, density: 1.24, price_per_gram: 3, active: true, sort_order: materials.length + 1, color_ids: [] };
  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">{c.materials}</h1>
          <button className="btn-secondary" onClick={() => setNewMat(true)} disabled={newMat}><Plus size={16} /> {c.addMaterial}</button></div>
        {newMat && <MaterialCard key="new" m={blankMat} colors={colors} />}
        {materials.map((m) => <MaterialCard key={m.id + JSON.stringify([m.price_per_gram, m.colors.length])} m={{ ...m, color_ids: m.colors.map((x) => x.id) }} colors={colors} />)}
      </section>
      <section className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">{c.colors}</h2>
          <button className="btn-secondary" onClick={() => setNewCol(true)} disabled={newCol}><Plus size={16} /> {c.addColor}</button></div>
        {newCol && <ColorRow key="new" col={{ name_en: '', name_ar: '', hex: '#3D6DFF', active: true, sort_order: colors.length + 1 }} />}
        {colors.map((col) => <ColorRow key={col.id} col={col} />)}
      </section>
    </div>
  );
}
