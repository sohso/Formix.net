'use client';
import Link from 'next/link';
import { Facebook, Instagram, Music2, MessageCircle } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useI18n } from '@/components/LanguageProvider';

export function SiteFooter() {
  const { t } = useI18n();
  const social = [
    { href: process.env.NEXT_PUBLIC_INSTAGRAM_URL, icon: Instagram, label: 'Instagram' },
    { href: process.env.NEXT_PUBLIC_FACEBOOK_URL, icon: Facebook, label: 'Facebook' },
    { href: process.env.NEXT_PUBLIC_TIKTOK_URL, icon: Music2, label: 'TikTok' },
  ].filter((s) => s.href);
  return (
    <footer className="mt-24 border-t border-ink-700">
      <div className="container-x flex flex-col gap-8 py-10 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-mist">{t.footer.tagline}</p>
        </div>
        <div className="flex flex-wrap gap-x-12 gap-y-6 text-sm">
          <div className="flex flex-col gap-2">
            <Link href="/order" className="text-mist hover:text-white">{t.nav.upload}</Link>
            <Link href="/track" className="text-mist hover:text-white">{t.nav.track}</Link>
            <Link href="/#contact" className="text-mist hover:text-white">{t.nav.contact}</Link>
          </div>
          {social.length > 0 && (
            <div>
              <p className="mb-2 text-mist">{t.footer.follow}</p>
              <div className="flex gap-2">
                {social.map(({ href, icon: Icon, label }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="btn-secondary !min-h-[40px] !px-3">
                    <Icon size={18} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-ink-800 py-4 text-center text-xs text-ink-500">
        © {new Date().getFullYear()} Formix. {t.footer.rights}
      </div>
    </footer>
  );
}

export function WhatsAppFab() {
  const n = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (!n) return null;
  return (
    <a href={`https://wa.me/${n}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="fixed bottom-4 end-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-ink-950 shadow-lg transition-transform hover:scale-105">
      <MessageCircle size={24} />
    </a>
  );
}
