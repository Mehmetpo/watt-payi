import { describe, it, expect } from 'vitest';
import { monthSlots, summarizeBills } from './billStats';

describe('monthSlots', () => {
  it('returns consecutive months ending at the newest bill, with gaps', () => {
    const bills = [{ period_month: '2026-02-01' }, { period_month: '2025-12-01' }];
    const slots = monthSlots(bills, 4);
    expect(slots.map((s) => s.month)).toEqual(['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01']);
    expect(slots.map((s) => s.bill !== null)).toEqual([false, true, false, true]);
  });

  it('is empty without bills', () => {
    expect(monthSlots([], 6)).toEqual([]);
  });
});

describe('summarizeBills', () => {
  it('returns null for fewer than two bills', () => {
    expect(summarizeBills([])).toBeNull();
    expect(summarizeBills([{ total_tl: 1000 }])).toBeNull();
  });

  it('computes rounded average, highest and lowest across bills', () => {
    const result = summarizeBills([
      { total_tl: 1000 },
      { total_tl: 2000 },
      { total_tl: 1500 },
    ]);
    expect(result).toEqual({ averageTl: 1500, highestTl: 2000, lowestTl: 1000, count: 3 });
  });

  it('rounds the average to the nearest lira', () => {
    const result = summarizeBills([{ total_tl: 1000 }, { total_tl: 1001 }]);
    expect(result?.averageTl).toBe(1001); // 1000.5 -> 1001
  });
});
