'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';
import { Field, Spinner } from '@/components/ui';
import { fmt } from '@/lib/i18n';
import { MAX_UPLOAD_MB } from '@/lib/constants';
import type { CatalogMaterial } from '@/lib/types';

export function HowItWorks() {
  const { t } = useI18n();
  return (
    <section id="how" className="container-x py-20">
      <h2 className="text-3xl font-semibold tracking-tight">{t.how.title}</h2>
      <p className="mt-2 text-mist">{t.how.sub}</p>
      <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {t.how.steps.map((s, i) => (
          <li key={s.t} className="border-t-2 border-ink-600 pt-5 transition-colors hover:border-accent">
            <span className="text-sm font-medium text-accent tabular-nums">{i + 1}</span>
            <h3 className="mt-2 text-lg font-medium leading-snug">{s.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-mist">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Bars({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-mist">{label}</span>
      <span className="flex gap-1" role="img" aria-label={`${value}/5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`h-1.5 w-5 rounded-sm ${n <= value ? 'bg-accent' : 'bg-ink-700'}`} />
        ))}
      </span>
    </div>
  );
}

export function MaterialsSection({ materials }: { materials: CatalogMaterial[] }) {
  const { t, lang } = useI18n();
  return (
    <section id="materials" className="border-y border-ink-700 bg-ink-900/40 py-20">
      <div className="container-x">
        <h2 className="text-3xl font-semibold tracking-tight">{t.materials.title}</h2>
        <p className="mt-2 text-mist">{t.materials.sub}</p>
        {materials.length === 0 ? (
          <p className="mt-8 text-mist">{t.materials.empty}</p>
        ) : (
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {materials.map((m) => (
              <article key={m.id} className="panel flex flex-col p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-2xl font-semibold" dir="ltr">{m.name}</h3>
                  <p className="text-sm text-mist tabular-nums">
                    <span className="font-medium text-white">{lang === 'ar' ? `${m.price_per_gram} ج.م` : `EGP ${m.price_per_gram}`}</span> {t.materials.perGram}
                  </p>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-mist">{lang === 'ar' ? m.description_ar : m.description_en}</p>
                <div className="mt-5 space-y-2.5">
                  <Bars value={m.properties.strength} label={t.materials.props.strength} />
                  <Bars value={m.properties.flexibility} label={t.materials.props.flexibility} />
                  <Bars value={m.properties.heat} label={t.materials.props.heat} />
                  <Bars value={m.properties.ease} label={t.materials.props.ease} />
                  <div className="flex justify-between text-sm">
                    <span className="text-mist">{t.materials.props.density}</span>
                    <span className="tabular-nums" dir="ltr">{m.density} g/cm³</span>
                  </div>
                </div>
                <h4 className="mt-5 text-sm font-medium">{t.materials.applications}</h4>
                <p className="mt-1 text-sm text-mist">{lang === 'ar' ? m.applications_ar : m.applications_en}</p>
                <h4 className="mt-5 text-sm font-medium">{t.materials.colors}</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.colors.map((c) => (
                    <span key={c.id} title={lang === 'ar' ? c.name_ar : c.name_en} aria-label={lang === 'ar' ? c.name_ar : c.name_en} className="h-6 w-6 rounded-full border border-white/20" style={{ background: c.hex }} />
                  ))}
                </div>
                <Link href={`/order?material=${m.slug}`} className="btn-secondary mt-6 w-full">
                  {fmt(t.materials.printIn, { name: m.name })}
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useI18n();
  return (
    <section id="faq" className="container-x py-20">
      <h2 className="text-3xl font-semibold tracking-tight">{t.faq.title}</h2>
      <div className="mt-8 max-w-3xl divide-y divide-ink-700 border-y border-ink-700">
        {t.faq.items.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <span className="text-xl text-mist transition-transform group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="pb-2 pt-1 leading-relaxed text-mist">{fmt(f.a, { mb: MAX_UPLOAD_MB })}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ContactSection() {
  const { t } = useI18n();
  const wa = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  const map = process.env.NEXT_PUBLIC_MAPS_EMBED_URL;
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '', website: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const err = (k: string) => (errs[k] ? (t.errors as Record<string, string>)[errs[k]] ?? t.errors.invalid : undefined);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    setErrs({});
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (r.ok) {
        setState('sent');
        setF({ name: '', phone: '', email: '', message: '', website: '' });
      } else {
        setErrs(j.fields ?? {});
        setState('error');
      }
    } catch {
      setState('error');
    }
  }
  return (
    <section id="contact" className="container-x py-20">
      <div className="grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">{t.contact.title}</h2>
          <p className="mt-2 max-w-md text-mist">{t.contact.sub}</p>
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-6">
              <MessageCircle size={18} /> {t.contact.whatsapp}
            </a>
          )}
          {map && (
            <div className="mt-8">
              <h3 className="mb-2 text-sm font-medium">{t.contact.area}</h3>
              <iframe src={map} title={t.contact.area} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-60 w-full rounded-lg border border-ink-700" />
            </div>
          )}
        </div>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden />
          <Field label={t.contact.name} error={err('name')}><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.contact.phone} optional={t.contact.optional} error={err('phone')}><input className="input" dir="ltr" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
            <Field label={t.contact.email} optional={t.contact.optional} error={err('email')}><input className="input" dir="ltr" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          </div>
          <Field label={t.contact.message} error={err('message')}><textarea className="input" value={f.message} onChange={set('message')} required /></Field>
          <button className="btn-primary" disabled={state === 'sending'}>
            {state === 'sending' && <Spinner />} {state === 'sending' ? t.contact.sending : t.contact.send}
          </button>
          {state === 'sent' && <p role="status" className="text-sm text-green-400">{t.contact.sent}</p>}
          {state === 'error' && !Object.keys(errs).length && <p role="alert" className="text-sm text-red-400">{t.order.errors.server}</p>}
        </form>
      </div>
    </section>
  );
}
