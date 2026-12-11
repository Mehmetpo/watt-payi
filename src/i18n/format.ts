import type { Lang } from './language';

const MONTHS: Record<Lang, readonly string[]> = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

export function numberLocale(lang: Lang): string {
  return lang === 'en' ? 'en-US' : 'tr-TR';
}

export function formatNumber(n: number, lang: Lang, opts?: Intl.NumberFormatOptions): string {
  return n.toLocaleString(numberLocale(lang), opts);
}

// Turkish writes the sign first (%12), English last (12%).
export function formatPercent(value: string | number, lang: Lang): string {
  return lang === 'en' ? `${value}%` : `%${value}`;
}

export function formatPeriod(iso: string, lang: Lang): string {
  // Read the month straight from the string: new Date('2026-12-01') is UTC
  // midnight, which is still November in any timezone west of UTC.
  const match = iso.match(/^(\d{4})-(\d{2})/);
  if (match) return `${MONTHS[lang][Number(match[2]) - 1]} ${match[1]}`;
  const d = new Date(iso);
  return `${MONTHS[lang][d.getMonth()]} ${d.getFullYear()}`;
}
