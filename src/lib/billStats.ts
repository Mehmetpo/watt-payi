export interface BillTotal {
  total_tl: number;
}

export interface BillSummary {
  averageTl: number;
  highestTl: number;
  lowestTl: number;
  count: number;
}

export interface MonthSlot<T> {
  /** `YYYY-MM-01`. */
  month: string;
  bill: T | null;
}

/**
 * The `count` calendar months ending at the newest bill, oldest first, so the
 * history chart keeps its shape (and shows the gaps) however few bills exist.
 * `bills` must be newest first.
 */
export function monthSlots<T extends { period_month: string }>(bills: T[], count: number): MonthSlot<T>[] {
  if (bills.length === 0) return [];
  const [year, month] = bills[0].period_month.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const index = year * 12 + (month - 1) - (count - 1 - i);
    const key = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
    return { month: key, bill: bills.find((b) => b.period_month.slice(0, 7) === key.slice(0, 7)) ?? null };
  });
}

/** Average / highest / lowest bill total. Returns null with fewer than 2 bills, where a summary would be noise. */
export function summarizeBills(bills: BillTotal[]): BillSummary | null {
  if (bills.length < 2) return null;
  const totals = bills.map((b) => b.total_tl);
  const sum = totals.reduce((a, b) => a + b, 0);
  return {
    averageTl: Math.round(sum / totals.length),
    highestTl: Math.max(...totals),
    lowestTl: Math.min(...totals),
    count: totals.length,
  };
}
