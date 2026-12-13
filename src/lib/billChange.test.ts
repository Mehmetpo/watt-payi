import { describe, it, expect } from 'vitest';
import { explainBillChange, roundBillChange } from './billChange';

const before = { totalTl: 600, kwh: 200, periodDays: 30 };

describe('explainBillChange', () => {
  it('calls a pure price rise a price rise', () => {
    const r = explainBillChange({ totalTl: 800, kwh: 200, periodDays: 30 }, before)!;
    expect(r.priceTl).toBeCloseTo(200);
    expect(r.usageTl).toBeCloseTo(0);
    expect(r.daysTl).toBeCloseTo(0);
  });

  it('separates a longer period from using more each day', () => {
    // 33 days at the old daily use would be 220 kWh; 250 were used.
    const r = explainBillChange({ totalTl: 750, kwh: 250, periodDays: 33 }, before)!;
    expect(r.priceTl).toBeCloseTo(0);
    expect(r.daysTl).toBeCloseTo(60);
    expect(r.usageTl).toBeCloseTo(90);
  });

  it('always adds up to the difference', () => {
    const now = { totalTl: 913.4, kwh: 231.7, periodDays: 34 };
    const r = explainBillChange(now, before)!;
    expect(r.priceTl + r.daysTl + r.usageTl).toBeCloseTo(now.totalTl - before.totalTl, 8);
  });

  it('leaves the period inside usage when a day count is missing', () => {
    const r = explainBillChange({ totalTl: 750, kwh: 250, periodDays: null }, before)!;
    expect(r.daysTl).toBe(0);
    expect(r.usageTl).toBeCloseTo(150);
  });

  it('says nothing without the kWh of both bills', () => {
    expect(explainBillChange({ ...before, kwh: null }, before)).toBeNull();
    expect(explainBillChange(before, { ...before, kwh: null })).toBeNull();
  });
});

describe('roundBillChange', () => {
  it('keeps the shown parts adding up to the shown difference', () => {
    const r = roundBillChange({ priceTl: 137.5, daysTl: 70, usageTl: 192.5 }, 400);
    expect(r.priceTl + r.daysTl + r.usageTl).toBe(400);
  });
});
