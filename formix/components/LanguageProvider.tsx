'use client';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { dictionaries, formatGrams, formatPrice, LANG_COOKIE, type Lang } from '@/lib/i18n';
import type { Dict } from '@/lib/i18n/en';

interface Ctx {
  lang: Lang;
  t: Dict;
  toggle: () => void;
  price: (n: number) => string;
  grams: (n: number) => string;
}
const LangContext = createContext<Ctx | null>(null);

export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initial);
  const toggle = useCallback(() => {
    const next: Lang = lang === 'en' ? 'ar' : 'en';
    setLang(next);
    document.cookie = `${LANG_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const value = useMemo<Ctx>(
    () => ({ lang, t: dictionaries[lang], toggle, price: (n) => formatPrice(n, lang), grams: (n) => formatGrams(n, lang) }),
    [lang, toggle],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useI18n() {
  const c = useContext(LangContext);
  if (!c) throw new Error('useI18n outside LanguageProvider');
  return c;
}
