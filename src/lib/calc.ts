export interface DeviceUsage {
  key: string;
  watt: number;
  hoursPerWeek: number;
  /** How many of this appliance the home has. Defaults to 1. */
  quantity?: number;
}

export interface BillCalibration {
  billTl: number;
  /** Rate printed on the bill. Only used to infer kWh when `kwh` is unknown. */
  ratePerKwh: number;
  /** Real consumption from the bill. Preferred: makes the TL/kWh rate all-in (taxes + fees included). */
  kwh?: number;
  /** Length of the billing period; defaults to an average month. */
  periodDays?: number;
}

export interface DeviceShare {
  key: string;
  monthlyKwhRaw: number;
  calibratedTl: number;
  pctShare: number;
}

export interface CalcResult {
  items: DeviceShare[];
  otherKwh: number;
  otherTl: number;
  otherPct: number;
  totalRawKwh: number;
  impliedKwh: number;
  calcRatio: number;
  /** TL per kWh actually paid (bill total / bill kWh). */
  effectiveRate: number;
}

export const WEEKS_PER_MONTH = 4.345;

/** Share of every bill always kept as "unknown": standby, chargers, bulbs and anything not listed. */
export const OTHER_RESERVE = 0.05;

/**
 * Average draw as a share of rated watts while the appliance is "on". Compressors, thermostats and
 * wash programmes only pull rated power part of the time, so hours × nameplate watts would overstate
 * them by 2-3×. These are rough estimates, not measurements. Unlisted appliances count in full.
 */
const DUTY_CYCLE: Record<string, number> = {
  fridge: 0.35,
  freezer: 0.4,
  minifridge: 0.4,
  ac: 0.6,
  waterdispenser: 0.3,
  waterheatertank: 0.4,
  dehumidifier: 0.6,
  spaceheater: 0.7,
  electricblanket: 0.5,
  aquarium: 0.5,
  washer: 0.5,
  dishwasher: 0.35,
  dryer: 0.8,
  oven: 0.55,
  iron: 0.45,
  stove: 0.6,
};

export function dutyCycle(key: string): number {
  return DUTY_CYCLE[key] ?? 1;
}

/** Billing periods outside ~3-6 weeks are almost certainly an OCR/typing slip, so fall back to a month. */
export function weeksInPeriod(periodDays?: number): number {
  return periodDays && periodDays >= 20 && periodDays <= 45 ? periodDays / 7 : WEEKS_PER_MONTH;
}

export function monthlyKwh(device: DeviceUsage): number {
  return (device.watt / 1000) * device.hoursPerWeek * WEEKS_PER_MONTH;
}

/** kWh a device really consumes over the billing period (duty cycle + period length applied). */
export function deviceKwh(device: DeviceUsage, weeks: number = WEEKS_PER_MONTH): number {
  return (device.watt / 1000) * device.hoursPerWeek * dutyCycle(device.key) * (device.quantity ?? 1) * weeks;
}

/**
 * Splits a bill across the selected devices, working in kWh and converting to TL at the rate the
 * household actually paid. Whatever the tracked devices don't explain is the "other" slice; it never
 * shrinks below OTHER_RESERVE of the bill, because some consumption is always untracked — if the
 * entered hours imply more than the rest of the bill, devices are scaled down proportionally.
 * A bill total can't say which appliance was overestimated, so nothing is "learned" from history.
 */
export function calculateBreakdown(
  devices: DeviceUsage[],
  bill: BillCalibration
): CalcResult {
  const weeks = weeksInPeriod(bill.periodDays);

  const rows = devices.map((d) => ({ key: d.key, kwhAdjusted: deviceKwh(d, weeks) }));

  const totalAdjKwh = rows.reduce((sum, r) => sum + r.kwhAdjusted, 0);

  const billKwh =
    bill.kwh && bill.kwh > 0 ? bill.kwh : bill.ratePerKwh > 0 ? bill.billTl / bill.ratePerKwh : 0;
  const effectiveRate = billKwh > 0 && bill.billTl > 0 ? bill.billTl / billKwh : 0;
  const calcRatio = billKwh > 0 ? totalAdjKwh / billKwh : 0;

  if (bill.billTl <= 0 || billKwh <= 0) {
    return {
      items: rows.map((r) => ({
        key: r.key,
        monthlyKwhRaw: r.kwhAdjusted,
        calibratedTl: 0,
        pctShare: 0,
      })),
      otherKwh: 0,
      otherTl: 0,
      otherPct: 0,
      totalRawKwh: totalAdjKwh,
      impliedKwh: billKwh,
      calcRatio,
      effectiveRate,
    };
  }

  const cap = billKwh * (1 - OTHER_RESERVE);
  const scale = totalAdjKwh > cap ? cap / totalAdjKwh : 1;

  const items = rows.map((r) => {
    const kwh = r.kwhAdjusted * scale;
    const tl = kwh * effectiveRate;
    return {
      key: r.key,
      monthlyKwhRaw: kwh,
      calibratedTl: tl,
      pctShare: (tl / bill.billTl) * 100,
    };
  });

  const otherKwh = Math.max(0, billKwh - totalAdjKwh * scale);
  const otherTl = otherKwh * effectiveRate;
  const otherPct = (otherTl / bill.billTl) * 100;

  return { items, otherKwh, otherTl, otherPct, totalRawKwh: totalAdjKwh, impliedKwh: billKwh, calcRatio, effectiveRate };
}
