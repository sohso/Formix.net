'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, FileBox, Minus, Plus, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';
import { Viewer3D } from '@/components/Viewer3D';
import { Field, Spinner } from '@/components/ui';
import { ALLOWED_EXT, INFILLS, LAYER_HEIGHTS, MAX_QTY, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '@/lib/constants';
import { GOVERNORATES } from '@/lib/governorates';
import { fmt } from '@/lib/i18n';
import { bboxOf, parseModel } from '@/lib/mesh';
import { customerSchema } from '@/lib/schemas';
import type { CatalogMaterial, Metrics, QuoteResult } from '@/lib/types';

type Phase = 'idle' | 'reading' | 'uploading' | 'analyzing' | 'ready' | 'error';
type Delivery = 'pickup' | 'delivery';
const EMPTY = { fullName: '', phone: '', whatsapp: '', email: '', governorate: '', city: '', address: '', notes: '' };

function uploadWithProgress(url: string, file: File, onProgress: (p: number) => void, ref: { current: XMLHttpRequest | null }) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    ref.current = xhr;
    xhr.open('PUT', url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('upload')));
    xhr.onerror = () => reject(new Error('upload'));
    xhr.onabort = () => reject(new Error('abort'));
    const body = new FormData(); // same shape the Supabase SDK sends for signed uploads
    body.append('cacheControl', '3600');
    body.append('', file);
    xhr.send(body);
  });
}

export function OrderWizard({ materials, deliveryFee, initialMaterial }: { materials: CatalogMaterial[]; deliveryFee: number; initialMaterial?: string }) {
  const { t, lang, price, grams } = useI18n();
  const o = t.order;

  // ---- model ----
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [positions, setPositions] = useState<Float32Array | null>(null);
  const [upload, setUpload] = useState<{ id: string; metrics: Metrics } | null>(null);
  const [dragging, setDragging] = useState(false);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const run = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  // ---- config ----
  const firstMat = materials.find((m) => m.slug === initialMaterial) ?? materials[0];
  const [materialId, setMaterialId] = useState(firstMat?.id ?? '');
  const material = materials.find((m) => m.id === materialId);
  const [colorId, setColorId] = useState(firstMat?.colors[0]?.id ?? '');
  const color = material?.colors.find((c) => c.id === colorId);
  const [layerHeight, setLayerHeight] = useState<number>(0.2);
  const [infill, setInfill] = useState<number>(20);
  const [quantity, setQuantity] = useState(1);
  const [supports, setSupports] = useState(false);
  const [highQuality, setHighQuality] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState<Delivery>('pickup');

  // ---- quote ----
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);

  // ---- customer / flow ----
  const [c, setC] = useState(EMPTY);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ number: string; phone: string } | null>(null);

  const dims = useMemo(() => (positions ? bboxOf(positions).size : null), [positions]);
  const tr = (k: string) => (t.errors as Record<string, string>)[k] ?? t.errors.invalid;
  const lang2 = (en: string, ar: string) => (lang === 'ar' ? ar : en);

  const reset = useCallback(() => {
    run.current++;
    xhr.current?.abort();
    setFile(null); setPhase('idle'); setProgress(0); setUploadErr(null); setPositions(null); setUpload(null); setQuote(null);
    if (input.current) input.current.value = '';
  }, []);

  async function handleFile(f: File) {
    reset();
    const my = ++run.current;
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const fail = (k: string) => { setUploadErr(k); setPhase('error'); };
    setFile(f);
    if (!(ALLOWED_EXT as readonly string[]).includes(ext)) return fail('type');
    if (f.size > MAX_UPLOAD_BYTES) return fail('size');
    if (f.size === 0) return fail('empty');

    setPhase('reading');
    await new Promise((r) => setTimeout(r, 30));
    let pos: Float32Array;
    try {
      pos = parseModel(ext, await f.arrayBuffer());
    } catch {
      return my === run.current ? fail('read') : undefined;
    }
    if (my !== run.current) return;
    setPositions(pos);

    try {
      setPhase('uploading');
      const init = await fetch('/api/uploads/init', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: f.name, size: f.size }) });
      const ij = await init.json();
      if (!init.ok) return my === run.current ? fail(ij.error === 'type' || ij.error === 'size' ? ij.error : 'upload') : undefined;
      await uploadWithProgress(ij.signedUrl, f, (p) => my === run.current && setProgress(p), xhr);
      if (my !== run.current) return;
      setPhase('analyzing');
      const done = await fetch('/api/uploads/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: ij.id }) });
      const dj = await done.json();
      if (my !== run.current) return;
      if (!done.ok) return fail('invalid');
      setUpload({ id: dj.id, metrics: dj.metrics });
      setPhase('ready');
    } catch (e) {
      if (my === run.current && (e as Error).message !== 'abort') fail('upload');
    }
  }

  // keep color valid when material changes
  useEffect(() => {
    if (material && !material.colors.some((x) => x.id === colorId)) setColorId(material.colors[0]?.id ?? '');
  }, [material, colorId]);

  // live server-side quote
  useEffect(() => {
    if (!upload || !material || !color) { setQuote(null); return; }
    const ctrl = new AbortController();
    setQuoteLoading(true);
    const h = setTimeout(async () => {
      try {
        const r = await fetch('/api/quote', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
          body: JSON.stringify({ uploadId: upload.id, materialId, colorId, layerHeight, infill, quantity, supports, highQuality, deliveryMethod }),
        });
        const j = await r.json();
        if (ctrl.signal.aborted) return;
        if (!r.ok) throw new Error(j.error);
        setQuote(j); setQuoteErr(null);
      } catch (e) {
        if (!ctrl.signal.aborted) { setQuote(null); setQuoteErr((e as Error).message); }
      } finally {
        if (!ctrl.signal.aborted) setQuoteLoading(false);
      }
    }, 250);
    return () => { clearTimeout(h); ctrl.abort(); };
  }, [upload, materialId, colorId, layerHeight, infill, quantity, supports, highQuality, deliveryMethod, material, color]);

  function validateCustomer() {
    const r = customerSchema.safeParse({ ...c, deliveryMethod });
    if (r.success) { setErrs({}); return true; }
    const e: Record<string, string> = {};
    for (const i of r.error.issues) e[String(i.path[0])] ??= i.message;
    setErrs(e);
    return false;
  }

  async function placeOrder() {
    if (!upload || !validateCustomer()) { setStep(2); return; }
    setPlacing(true); setSubmitErr(null);
    try {
      const r = await fetch('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uploadId: upload.id, materialId, colorId, layerHeight, infill, quantity, supports, highQuality, ...c, deliveryMethod }),
      });
      const j = await r.json();
      if (!r.ok) {
        if (j.fields) { setErrs(j.fields); setStep(2); }
        setSubmitErr(j.error === 'rate' ? o.errors.rate : j.error === 'option_unavailable' ? o.errors.unavailable : j.error === 'upload_not_ready' ? o.errors.upload_not_ready : o.errors.server);
        return;
      }
      setDone({ number: j.orderNumber, phone: c.phone });
      window.scrollTo({ top: 0 });
    } catch {
      setSubmitErr(o.errors.server);
    } finally {
      setPlacing(false);
    }
  }

  // ---------- success ----------
  if (done) {
    return (
      <div className="container-x py-20">
        <div className="panel mx-auto max-w-xl p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent"><Check size={26} /></span>
          <h1 className="mt-5 text-2xl font-semibold">{o.success.title}</h1>
          <p className="mt-6 text-sm text-mist">{o.success.number}</p>
          <p className="mt-1 text-3xl font-semibold tracking-wide tabular-nums" dir="ltr">{done.number}</p>
          <p className="mx-auto mt-5 max-w-md leading-relaxed text-mist">{fmt(o.success.body, { phone: done.phone })}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/track?n=${done.number}`} className="btn-primary">{o.success.track}</Link>
            <button className="btn-secondary" onClick={() => { setDone(null); reset(); setStep(0); setC(EMPTY); }}>{o.success.another}</button>
          </div>
        </div>
      </div>
    );
  }

  const busy = phase === 'reading' || phase === 'uploading' || phase === 'analyzing';
  const canContinue = step === 0 ? phase === 'ready' : step === 1 ? !!quote && !quoteLoading : true;
  const mm = o.upload.mm;
  const colorName = color ? lang2(color.name_en, color.name_ar) : '';
  const tid = (k: string) => (o.upload.warnings as Record<string, string>)[k];

  const Quote = (
    <section className="panel p-5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{o.quote.title}</h2>
        <span className="rounded border border-ink-600 px-2 py-0.5 text-xs text-mist">{quote?.method === 'slicer' ? 'Slicer' : o.quote.preliminary}</span>
      </div>
      {!upload || !material || !color ? (
        <p className="mt-3 text-sm text-mist">{o.quote.pick}</p>
      ) : quoteErr ? (
        <p role="alert" className="mt-3 text-sm text-red-400">{o.quote.error}</p>
      ) : !quote ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-mist"><Spinner /> {o.quote.calculating}</p>
      ) : (
        <div className={quoteLoading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <dl className="mt-4 space-y-2 text-sm">
            <Row k={o.quote.material} v={material.name} />
            <Row k={o.quote.color} v={<span className="inline-flex items-center gap-2"><i className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ background: color.hex }} />{colorName}</span>} />
            <Row k={o.quote.quantity} v={quantity} />
            <Row k={o.quote.weightPer} v={grams(quote.weight_per_item_g)} />
            <Row k={o.quote.weightTotal} v={grams(quote.total_weight_g)} />
          </dl>
          <dl className="mt-4 space-y-1.5 border-t border-ink-700 pt-4 text-sm text-mist">
            {quote.lines.map((l) => <Row key={l.key} k={o.quote.lines[l.key]} v={price(l.amount)} />)}
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-ink-700 pt-4">
            <span className="font-medium">{o.quote.total}</span>
            <span className="text-2xl font-semibold tabular-nums">{price(quote.total)}</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-mist">{quote.method === 'slicer' ? o.quote.slicerNote : o.quote.note}</p>
          <p className="mt-2 text-xs leading-relaxed text-mist">{o.quote.disclaimer}</p>
        </div>
      )}
    </section>
  );

  return (
    <div className="container-x py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{o.title}</h1>
      <p className="mt-2 max-w-xl text-mist">{o.sub}</p>

      <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Progress">
        {o.steps.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i > 0 && phase !== 'ready'} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}
              className={`w-full border-t-2 pt-2 text-start text-xs transition-colors sm:text-sm ${i === step ? 'border-accent text-white' : i < step ? 'border-ink-500 text-mist' : 'border-ink-700 text-ink-500'}`}>
              <span className="tabular-nums">{i + 1}</span> <span className="hidden sm:inline">{label}</span>
              <span className="block truncate sm:hidden">{label}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* LEFT: preview */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative">
            <Viewer3D positions={positions} color={color?.hex} className="h-[300px] sm:h-[400px] lg:h-[480px]" />
            {!positions && (
              <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-ink-500">
                {phase === 'reading' ? <span className="flex items-center gap-2 text-mist"><Spinner /> {t.viewer.loading}</span> : t.viewer.empty}
              </p>
            )}
          </div>
          {dims && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-mist">{o.upload.dimensions}</span>
              <span className="tabular-nums" dir="ltr">
                X {dims[0].toFixed(1)} × Y {dims[1].toFixed(1)} × Z {dims[2].toFixed(1)} mm
              </span>
            </div>
          )}
          {upload?.metrics.warnings.map((w) => tid(w) && (
            <p key={w} className="mt-3 flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{tid(w)}</p>
          ))}
        </div>

        {/* RIGHT: steps */}
        <div className="space-y-6">
          {step === 0 && (
            <section>
              <h2 className="text-lg font-medium">{o.upload.title}</h2>
              {!file ? (
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                  className={`mt-4 flex flex-col items-center rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors ${dragging ? 'border-accent bg-accent/10' : 'border-ink-600 bg-ink-900'}`}>
                  <UploadCloud size={32} className="text-accent" />
                  <p className="mt-3 font-medium">{o.upload.drop}</p>
                  <p className="my-2 text-sm text-mist">{o.upload.or}</p>
                  <button type="button" className="btn-primary" onClick={() => input.current?.click()}>{o.upload.browse}</button>
                  <p className="mt-4 text-xs text-mist">{fmt(o.upload.formats, { mb: MAX_UPLOAD_MB })}</p>
                </div>
              ) : (
                <div className="panel mt-4 p-4">
                  <div className="flex items-center gap-3">
                    <FileBox className="shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium" dir="ltr">{file.name}</p>
                      <p className="text-xs text-mist tabular-nums">{(file.size / 1048576).toFixed(2)} MB</p>
                    </div>
                    <button type="button" className="btn-ghost !px-2" onClick={() => input.current?.click()} aria-label={o.upload.replace} title={o.upload.replace}><RefreshCw size={18} /></button>
                    <button type="button" className="btn-ghost !px-2" onClick={reset} aria-label={o.upload.remove} title={o.upload.remove}><Trash2 size={18} /></button>
                  </div>
                  {busy && (
                    <div className="mt-4">
                      <div className="h-1.5 overflow-hidden rounded bg-ink-700" role="progressbar" aria-valuenow={phase === 'uploading' ? progress : undefined}>
                        <div className={`h-full bg-accent transition-all ${phase === 'uploading' ? '' : 'w-full animate-pulse'}`} style={phase === 'uploading' ? { width: `${progress}%` } : undefined} />
                      </div>
                      <p className="mt-2 flex items-center gap-2 text-sm text-mist"><Spinner />
                        {phase === 'reading' ? o.upload.reading : phase === 'uploading' ? fmt(o.upload.uploading, { p: progress }) : o.upload.analyzing}
                      </p>
                    </div>
                  )}
                  {phase === 'ready' && <p className="mt-3 flex items-center gap-2 text-sm text-green-400"><Check size={16} /> {o.upload.ready}</p>}
                  {phase === 'error' && uploadErr && (
                    <p role="alert" className="mt-3 text-sm text-red-400">{fmt((o.upload.errors as Record<string, string>)[uploadErr] ?? o.upload.errors.upload, { mb: MAX_UPLOAD_MB })}</p>
                  )}
                </div>
              )}
              <input ref={input} type="file" className="sr-only" tabIndex={-1} accept=".stl,.3mf,.obj,model/stl,model/obj,model/3mf" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </section>
          )}

          {step === 1 && (
            <section className="space-y-6">
              <h2 className="text-lg font-medium">{o.config.title}</h2>
              {materials.length === 0 && <p className="text-mist">{o.config.noMaterials}</p>}
              <div role="radiogroup" aria-label={o.config.material}>
                <span className="label">{o.config.material}</span>
                <div className="grid grid-cols-3 gap-2">
                  {materials.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={m.id === materialId} onClick={() => setMaterialId(m.id)} className="chip !min-h-[52px] flex-col !gap-0" dir="ltr">
                      <span className="font-medium">{m.name}</span>
                    </button>
                  ))}
                </div>
                {material && <p className="mt-2 text-sm text-mist">{lang2(material.description_en, material.description_ar)}</p>}
              </div>

              <div role="radiogroup" aria-label={o.config.color}>
                <span className="label">{o.config.color}{colorName && <span className="font-normal text-mist"> : {colorName}</span>}</span>
                {material?.colors.length ? (
                  <div className="flex flex-wrap gap-2.5">
                    {material.colors.map((col) => (
                      <button key={col.id} type="button" role="radio" aria-checked={col.id === colorId} aria-label={lang2(col.name_en, col.name_ar)} title={lang2(col.name_en, col.name_ar)} onClick={() => setColorId(col.id)}
                        className={`h-11 w-11 rounded-full border border-white/20 transition-shadow ${col.id === colorId ? 'ring-2 ring-accent ring-offset-2 ring-offset-ink-950' : 'hover:ring-2 hover:ring-ink-500 hover:ring-offset-2 hover:ring-offset-ink-950'}`}
                        style={{ background: col.hex }} />
                    ))}
                  </div>
                ) : <p className="text-sm text-mist">{o.config.noColors}</p>}
              </div>

              <div role="radiogroup" aria-label={o.config.layer}>
                <span className="label">{o.config.layer}</span>
                <div className="flex flex-wrap gap-2" dir="ltr">
                  {LAYER_HEIGHTS.map((v) => <button key={v} type="button" role="radio" aria-checked={layerHeight === v} className="chip" onClick={() => setLayerHeight(v)}>{v.toFixed(2)} mm</button>)}
                </div>
                <p className="mt-1.5 text-xs text-mist">{o.config.layerHint}</p>
              </div>

              <div role="radiogroup" aria-label={o.config.infill}>
                <span className="label">{o.config.infill}</span>
                <div className="flex flex-wrap gap-2" dir="ltr">
                  {INFILLS.map((v) => <button key={v} type="button" role="radio" aria-checked={infill === v} className="chip" onClick={() => setInfill(v)}>{v}%</button>)}
                </div>
                <p className="mt-1.5 text-xs text-mist">{o.config.infillHint}</p>
              </div>

              <div>
                <span className="label">{o.config.quantity}</span>
                <div className="inline-flex items-center rounded-md border border-ink-600" dir="ltr">
                  <button type="button" className="btn-ghost !px-3" aria-label="-" onClick={() => setQuantity((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
                  <input className="h-11 w-16 border-x border-ink-600 bg-transparent text-center tabular-nums focus:outline-none" inputMode="numeric" aria-label={o.config.quantity} value={quantity}
                    onChange={(e) => setQuantity(Math.min(MAX_QTY, Math.max(1, parseInt(e.target.value.replace(/\D/g, ''), 10) || 1)))} />
                  <button type="button" className="btn-ghost !px-3" aria-label="+" onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))}><Plus size={16} /></button>
                </div>
              </div>

              <details className="panel p-4" open={supports || highQuality}>
                <summary className="min-h-[32px] cursor-pointer font-medium">{o.config.advanced}</summary>
                <div className="mt-3 space-y-4">
                  <Toggle checked={supports} onChange={setSupports} label={o.config.supports} hint={o.config.supportsHint} />
                  <Toggle checked={highQuality} onChange={setHighQuality} label={o.config.hq} hint={o.config.hqHint} />
                </div>
              </details>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4">
              <h2 className="text-lg font-medium">{o.details.title}</h2>
              <Field label={o.details.fullName} error={errs.fullName && tr(errs.fullName)}><input className="input" autoComplete="name" value={c.fullName} onChange={(e) => setC({ ...c, fullName: e.target.value })} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={o.details.phone} error={errs.phone && tr(errs.phone)}><input className="input" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01012345678" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
                <Field label={o.details.whatsapp} optional={o.details.optional} error={errs.whatsapp && tr(errs.whatsapp)}><input className="input" dir="ltr" inputMode="tel" value={c.whatsapp} onChange={(e) => setC({ ...c, whatsapp: e.target.value })} /></Field>
              </div>
              <Field label={o.details.email} optional={o.details.optional} error={errs.email && tr(errs.email)}><input className="input" dir="ltr" type="email" autoComplete="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></Field>

              <div role="radiogroup" aria-label={o.details.method}>
                <span className="label">{o.details.method}</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['pickup', 'delivery'] as const).map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={deliveryMethod === m} onClick={() => setDeliveryMethod(m)} className="chip !h-auto flex-col items-start gap-1 py-3 text-start">
                      <span className="font-medium">{o.details[m]}</span>
                      <span className="text-xs font-normal text-mist">{m === 'pickup' ? o.details.pickupHint : fmt(o.details.deliveryHint, { fee: price(deliveryFee) })}</span>
                    </button>
                  ))}
                </div>
              </div>

              {deliveryMethod === 'delivery' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={o.details.governorate} error={errs.governorate && tr(errs.governorate)}>
                      <select className="input" value={c.governorate} onChange={(e) => setC({ ...c, governorate: e.target.value })} autoComplete="address-level1">
                        <option value="">{o.details.select}</option>
                        {GOVERNORATES.map((g) => <option key={g.en} value={g.en}>{lang2(g.en, g.ar)}</option>)}
                      </select>
                    </Field>
                    <Field label={o.details.city} error={errs.city && tr(errs.city)}><input className="input" autoComplete="address-level2" value={c.city} onChange={(e) => setC({ ...c, city: e.target.value })} /></Field>
                  </div>
                  <Field label={o.details.address} error={errs.address && tr(errs.address)}><textarea className="input" autoComplete="street-address" value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></Field>
                </>
              )}
              <Field label={o.details.notes} optional={o.details.optional}><textarea className="input" placeholder={o.details.notesPh} value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} /></Field>
            </section>
          )}

          {step === 3 && upload && material && color && (
            <section className="space-y-4">
              <h2 className="text-lg font-medium">{o.review.title}</h2>
              <Block title={o.review.model} onEdit={() => setStep(0)} edit={o.review.edit}>
                <Row k={o.upload.title} v={<span dir="ltr" className="break-all">{file?.name}</span>} />
                {dims && <Row k={o.upload.dimensions} v={<span dir="ltr">{dims.map((d) => d.toFixed(1)).join(' × ')} {mm === 'مم' ? 'mm' : mm}</span>} />}
              </Block>
              <Block title={o.review.print} onEdit={() => setStep(1)} edit={o.review.edit}>
                <Row k={o.quote.material} v={material.name} />
                <Row k={o.quote.color} v={<span className="inline-flex items-center gap-2"><i className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ background: color.hex }} />{colorName}</span>} />
                <Row k={o.review.layer} v={<span dir="ltr">{layerHeight.toFixed(2)} mm</span>} />
                <Row k={o.review.infill} v={`${infill}%`} />
                <Row k={o.quote.quantity} v={quantity} />
                {supports && <Row k={o.review.supportsOn} v={<Check size={16} />} />}
                {highQuality && <Row k={o.review.hqOn} v={<Check size={16} />} />}
                {quote && <><Row k={o.quote.weightPer} v={grams(quote.weight_per_item_g)} /><Row k={o.quote.weightTotal} v={grams(quote.total_weight_g)} /></>}
              </Block>
              <Block title={o.review.customer} onEdit={() => setStep(2)} edit={o.review.edit}>
                <Row k={o.details.fullName} v={c.fullName} />
                <Row k={o.details.phone} v={<span dir="ltr">{c.phone}</span>} />
                {c.whatsapp && <Row k={o.details.whatsapp} v={<span dir="ltr">{c.whatsapp}</span>} />}
                {c.email && <Row k={o.details.email} v={<span dir="ltr">{c.email}</span>} />}
                <Row k={o.review.receive} v={o.details[deliveryMethod]} />
                {deliveryMethod === 'delivery' && <Row k={o.details.address} v={`${lang2(GOVERNORATES.find((g) => g.en === c.governorate)?.en ?? '', GOVERNORATES.find((g) => g.en === c.governorate)?.ar ?? '')}, ${c.city}, ${c.address}`} />}
                {c.notes && <Row k={o.details.notes} v={c.notes} />}
              </Block>
            </section>
          )}

          {step >= 1 && Quote}

          {submitErr && <p role="alert" className="text-sm text-red-400">{submitErr}</p>}

          <div className="flex items-center justify-between gap-3">
            {step > 0 ? <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}>{o.review.back}</button> : <span />}
            {step < 3 ? (
              <button type="button" className="btn-primary" disabled={!canContinue} onClick={() => { if (step === 2 && !validateCustomer()) return; setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                {o.review.next}
              </button>
            ) : (
              <button type="button" className="btn-primary !min-h-[48px] px-8" disabled={placing || !quote} onClick={placeOrder}>
                {placing && <Spinner />} {placing ? o.review.placing : o.review.placeOrder}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-mist">{k}</dt>
      <dd className="text-end tabular-nums text-white">{v}</dd>
    </div>
  );
}
function Block({ title, edit, onEdit, children }: { title: string; edit: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-medium">{title}</h3>
        <button type="button" className="text-sm text-accent hover:text-accent-hover" onClick={onEdit}>{edit}</button>
      </div>
      <dl className="space-y-2 text-sm">{children}</dl>
    </div>
  );
}
function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 h-5 w-5 accent-[#3D6DFF]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-mist">{hint}</span></span>
    </label>
  );
}
