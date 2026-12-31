import { en, type Dict } from './en';
import { ar } from './ar';

export type Lang = 'en' | 'ar';
export const dictionaries: Record<Lang, Dict> = { en, ar };
export const LANG_COOKIE = 'formix_lang';

export function fmt(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
export function formatPrice(n: number, lang: Lang) {
  const v = Math.round(n).toLocaleString('en-US');
  return lang === 'ar' ? `${v} ج.م` : `EGP ${v}`;
}
export function formatGrams(n: number, lang: Lang) {
  const v = (Math.round(n * 10) / 10).toLocaleString('en-US');
  return lang === 'ar' ? `${v} جم` : `${v} g`;
}
