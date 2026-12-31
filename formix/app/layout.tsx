import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/components/LanguageProvider';
import { dictionaries, LANG_COOKIE, type Lang } from '@/lib/i18n';

const latin = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-latin', display: 'swap' });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '500', '600', '700'], variable: '--font-arabic', display: 'swap' });

async function currentLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === 'ar' ? 'ar' : 'en';
}

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionaries[await currentLang()].meta;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    metadataBase: site ? new URL(site) : undefined,
    title: { default: t.title, template: '%s | Formix' },
    description: t.description,
    openGraph: { title: t.title, description: t.description, siteName: 'Formix', type: 'website', locale: 'en_EG' },
    twitter: { card: 'summary', title: t.title, description: t.description },
  };
}
export const viewport: Viewport = { themeColor: '#0E1013', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} className={`${latin.variable} ${arabic.variable}`}>
      <body>
        <LanguageProvider initial={lang}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
