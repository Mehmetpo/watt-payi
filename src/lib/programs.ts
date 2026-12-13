/**
 * Choices that set an appliance's wattage for people who don't know it. For wash
 * and dry programmes the watts are picked so that watt × cycle hours × duty
 * cycle comes to that programme's usual energy per cycle (rough estimates).
 */
export interface Program {
  id: string;
  watt: number;
}

export const PROGRAMS: Readonly<Record<string, Program[]>> = {
  // about 0.4, 0.7 and 1.2 kWh a wash
  washer: [{ id: 'cold', watt: 400 }, { id: 'warm', watt: 700 }, { id: 'hot', watt: 1200 }],
  // about 0.9, 1.2 and 1.6 kWh a wash
  dishwasher: [{ id: 'eco', watt: 850 }, { id: 'normal', watt: 1150 }, { id: 'intensive', watt: 1500 }],
  // about 1.8 and 3.4 kWh a load
  dryer: [{ id: 'heatpump', watt: 1500 }, { id: 'condenser', watt: 2800 }],
  lighting: [{ id: 'led', watt: 9 }, { id: 'saver', watt: 18 }, { id: 'classic', watt: 60 }],
};

export const LAMP_WATT = 9;
export const DEFAULT_LAMPS = 6;
/** Lighting used to be one wattage for the whole home; anything above this is such an old value. */
const MAX_LAMP_WATT = 100;

export const isOldLightingWatt = (watt: number): boolean => watt > MAX_LAMP_WATT;

/** Re-expresses an old whole-home lighting wattage as LED-sized lamps, keeping the total. */
export function toLamps<T extends { key: string; watt: number; quantity?: number }>(usage: T): T {
  if (usage.key !== 'lighting' || !isOldLightingWatt(usage.watt)) return usage;
  const lamps = Math.round((usage.watt * (usage.quantity ?? 1)) / LAMP_WATT);
  return { ...usage, watt: LAMP_WATT, quantity: Math.min(60, Math.max(1, lamps)) };
}
