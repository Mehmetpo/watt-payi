import { describe, expect, it } from 'vitest';
import { monthKeyFromIso, monthKeyOf, shiftMonth } from './periodMonth';

describe('periodMonth', () => {
  it('uses the local month, not UTC', () => {
    expect(monthKeyOf(new Date(2026, 11, 1, 0, 30))).toBe('2026-12-01');
  });

  it('shifts across year boundaries', () => {
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
    expect(shiftMonth('2025-12-01', 1)).toBe('2026-01-01');
    expect(shiftMonth('2026-05-01', -17)).toBe('2024-12-01');
  });

  it('reads a month from a date string', () => {
    expect(monthKeyFromIso('2026-11-28')).toBe('2026-11-01');
    expect(monthKeyFromIso('2026-13-01')).toBeNull();
    expect(monthKeyFromIso(null)).toBeNull();
  });
});
