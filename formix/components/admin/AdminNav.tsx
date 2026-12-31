'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { LangSwitch } from '@/components/SiteHeader';
import { useI18n } from '@/components/LanguageProvider';

export function AdminNav({ email }: { email: string }) {
  const { t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const items = [
    { href: '/admin', label: t.admin.nav.orders, match: (p: string) => p === '/admin' || p.startsWith('/admin/orders') },
    { href: '/admin/catalog', label: t.admin.nav.catalog, match: (p: string) => p.startsWith('/admin/catalog') },
    { href: '/admin/pricing', label: t.admin.nav.pricing, match: (p: string) => p.startsWith('/admin/pricing') },
  ];
  async function out() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
    router.refresh();
  }
  return (
    <header className="border-b border-ink-700 bg-ink-950/90">
      <div className="container-x flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
        <Link href="/admin" aria-label={t.admin.brand}><Logo /></Link>
        <nav className="flex flex-1 flex-wrap gap-1" aria-label="Admin">
          {items.map((i) => (
            <Link key={i.href} href={i.href} aria-current={i.match(path) ? 'page' : undefined} className={`rounded-md px-3 py-2 text-sm ${i.match(path) ? 'bg-ink-800 text-white' : 'text-mist hover:text-white'}`}>{i.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link href="/" className="btn-ghost text-sm">{t.admin.nav.site}</Link>
          <LangSwitch />
          <button className="btn-secondary !min-h-[40px]" onClick={out} title={email}>{t.admin.nav.signout}</button>
        </div>
      </div>
    </header>
  );
}
