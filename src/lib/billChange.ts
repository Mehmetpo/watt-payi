export interface ComparableBill {
  totalTl: number;
  /** Consumption as written on the bill; null when the household didn't enter it. */
  kwh: number | null;
  periodDays: number | null;
}

export interface BillChange {
  /** TL due to a different price per kWh. */
  priceTl: number;
  /** TL due to a longer or shorter billing period. */
  daysTl: number;
  /** TL due to using more or less each day. */
  usageTl: number;
}

/**
 * Splits the difference between two bills into why it happened. The three parts
 * add up to the difference exactly: price is measured on this bill's kWh, and
 * the change in kWh at last bill's price. Without both kWh figures nothing can
 * be said; without both day counts the period's share stays inside usage.
 */
export function explainBillChange(current: ComparableBill, previous: ComparableBill): BillChange | null {
  if (!current.kwh || !previous.kwh || current.totalTl <= 0 || previous.totalTl <= 0) return null;
  const price = current.totalTl / current.kwh;
  const oldPrice = previous.totalTl / previous.kwh;
  const priceTl = (price - oldPrice) * current.kwh;
  const kwhTl = (current.kwh - previous.kwh) * oldPrice;
  const daysTl =
    current.periodDays && previous.periodDays
      ? (current.periodDays - previous.periodDays) * (previous.kwh / previous.periodDays) * oldPrice
      : 0;
  return { priceTl, daysTl, usageTl: kwhTl - daysTl };
}

/** Whole-TL parts that add up to the whole-TL difference; the largest part takes the rounding. */
export function roundBillChange(change: BillChange, difference: number): BillChange {
  const parts = [change.priceTl, change.daysTl, change.usageTl];
  const rounded = parts.map(Math.round);
  const largest = parts.reduce((best, part, i) => (Math.abs(part) > Math.abs(parts[best]) ? i : best), 0);
  rounded[largest] += Math.round(difference) - rounded.reduce((sum, part) => sum + part, 0);
  const [priceTl, daysTl, usageTl] = rounded;
  return { priceTl, daysTl, usageTl };
}
