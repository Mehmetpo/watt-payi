import { describe, it, expect } from 'vitest';
import { PROGRAMS, toLamps } from './programs';
import { deviceKwh } from './calc';
import { CYCLE_HOURS } from '../data/deviceCatalog';

const perCycle = (key: string, id: string) =>
  deviceKwh({ key, watt: PROGRAMS[key].find((p) => p.id === id)!.watt, hoursPerWeek: CYCLE_HOURS[key] }, 1);

describe('programmes', () => {
  it('come to the energy per cycle they stand for', () => {
    expect(perCycle('washer', 'cold')).toBeCloseTo(0.4, 1);
    expect(perCycle('washer', 'hot')).toBeCloseTo(1.2, 1);
    expect(perCycle('dishwasher', 'eco')).toBeCloseTo(0.9, 1);
    expect(perCycle('dryer', 'condenser')).toBeCloseTo(3.4, 1);
  });
});

describe('toLamps', () => {
  it('keeps the total when turning an old lighting wattage into lamps', () => {
    expect(toLamps({ key: 'lighting', watt: 150 })).toEqual({ key: 'lighting', watt: 9, quantity: 17 });
  });

  it('leaves lamps and other appliances alone', () => {
    const lamps = { key: 'lighting', watt: 18, quantity: 4 };
    expect(toLamps(lamps)).toBe(lamps);
    const tv = { key: 'tv', watt: 150 };
    expect(toLamps(tv)).toBe(tv);
  });
});
