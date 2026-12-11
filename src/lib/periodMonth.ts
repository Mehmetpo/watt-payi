/**
 * A bill's period is stored as the first day of its month, `YYYY-MM-01`.
 * These helpers work on that string directly in local time; going through
 * `Date#toISOString()` shifts the day across midnight UTC (e.g. 00:30 on the
 * 1st in Türkiye is still the previous month in UTC).
 */
export type MonthKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function monthKeyOf(date: Date): MonthKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-01`;
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const [y, m] = key.split('-').map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}-01`;
}

/** Normalizes any `YYYY-MM-DD…` date string to its month key, or null. */
export function monthKeyFromIso(iso: string | null | undefined): MonthKey | null {
  const match = iso?.match(/^(\d{4})-(\d{2})/);
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? `${match[1]}-${match[2]}-01` : null;
}
