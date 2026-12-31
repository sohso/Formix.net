'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useI18n } from '@/components/LanguageProvider';

export function LangSwitch({ className = '' }: { className?: string }) {
  const { t, toggle } = useI18n();
  return (
    <button type="button" onClick={toggle} className={`btn-ghost min-w-[72px] ${className}`} aria-label="Switch language / تغيير اللغة">
      {t.nav.language}
    </button>
  );
}

export function SiteHeader() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const links = [
    { href: '/', label: t.nav.home },
    { href: '/#how', label: t.nav.how },
    { href: '/#materials', label: t.nav.materials },
    { href: '/order', label: t.nav.upload },
    { href: '/#contact', label: t.nav.contact },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-ink-700/70 bg-ink-950/85 backdrop-blur">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label="Formix" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm text-mist transition-colors hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch />
          <Link href="/order" className="btn-primary hidden sm:inline-flex">
            {t.nav.quote}
          </Link>
          <button type="button" className="btn-ghost lg:hidden" aria-expanded={open} aria-label={t.nav.menu} onClick={() => setOpen((o) => !o)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-ink-700 bg-ink-950 lg:hidden" aria-label="Mobile">
          <div className="container-x flex flex-col py-3">
            {[...links, { href: '/track', label: t.nav.track }].map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-md px-1 py-3 text-base text-white">
                {l.label}
              </Link>
            ))}
            <Link href="/order" onClick={() => setOpen(false)} className="btn-primary mt-2 sm:hidden">
              {t.nav.quote}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
