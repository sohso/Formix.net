'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false, loading: () => <div className="h-[340px] sm:h-[440px] lg:h-[520px]" /> });

export function Hero() {
  const { t } = useI18n();
  return (
    <section className="container-x grid items-center gap-8 pb-8 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
      <div>
        <h1 className="text-balance text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">{t.hero.title}</h1>
        <p className="mt-5 max-w-lg text-lg leading-relaxed text-mist">{t.hero.sub}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/order" className="btn-primary !min-h-[48px] px-7 text-base">{t.hero.cta}</Link>
          <Link href="/#how" className="btn-secondary !min-h-[48px] px-7 text-base">{t.hero.cta2}</Link>
        </div>
        <ul className="mt-10 space-y-2.5 text-sm text-mist">
          {t.hero.facts.map((f) => (
            <li key={f} className="flex items-center gap-2.5">
              <Check size={16} className="text-accent" /> {f}
            </li>
          ))}
        </ul>
      </div>
      <HeroScene />
    </section>
  );
}
