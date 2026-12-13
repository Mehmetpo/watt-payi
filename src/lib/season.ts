export type Season = 'summer' | 'mild' | 'winter';

/** Season of a bill month given as `YYYY-MM…`, as it is in Turkey. */
export function seasonOf(month: string): Season {
  const m = Number(month.slice(5, 7));
  if (m >= 6 && m <= 9) return 'summer';
  return m === 12 || m <= 3 ? 'winter' : 'mild';
}

// Typical hours a week for appliances whose use follows the weather. Never 0:
// a selected appliance must not drop out of the split without being noticed.
const SEASONAL_HOURS: Record<string, Record<Season, number>> = {
  ac: { summer: 28, mild: 7, winter: 7 },
  fan: { summer: 21, mild: 7, winter: 1 },
  spaceheater: { summer: 1, mild: 4, winter: 14 },
  electricblanket: { summer: 0.5, mild: 2, winter: 14 },
};

export const isSeasonal = (key: string): boolean => key in SEASONAL_HOURS;

export function seasonalHours(key: string, month: string): number | undefined {
  return SEASONAL_HOURS[key]?.[seasonOf(month)];
}
