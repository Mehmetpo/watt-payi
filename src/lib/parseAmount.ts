/**
 * Reads a typed or pasted number that may carry thousands separators:
 * "1.842,50", "1,842.50", "1842,5" and "842.50" all work.
 *
 * `group` is the locale's thousands separator. A lone one followed by exactly
 * three digits is read as grouping ("1.842" → 1842 in Turkish). Leave it out
 * for fields where three decimals are real, such as the unit price.
 *
 * Returns null when the text isn't a number, so the caller can say so instead
 * of silently keeping the old value.
 */
export function parseAmount(text: string, group?: '.' | ','): number | null {
  if (text === '') return 0;
  if (!/^\d*([.,]\d*)*$/.test(text)) return null;

  const separators = text.match(/[.,]/g) ?? [];
  if (separators.length === 0) return Number(text);

  const last = text.lastIndexOf(separators[separators.length - 1]);
  const lastSep = text[last];
  const whole = text.slice(0, last);
  const tail = text.slice(last + 1);

  // Every separator is the same and there are several: all grouping.
  if (separators.length > 1 && separators.every((s) => s === lastSep)) return grouped(text, lastSep);
  if (separators.length === 1) {
    if (lastSep === group && tail.length === 3 && /^[1-9]\d{0,2}$/.test(whole)) return Number(whole + tail);
    return number(`${whole}.${tail}`);
  }

  // Mixed: the last one is the decimal point, the rest must be valid grouping.
  const other = lastSep === ',' ? '.' : ',';
  const integer = grouped(whole, other);
  return integer === null ? null : number(`${integer}.${tail}`);
}

function grouped(text: string, sep: string): number | null {
  const parts = text.split(sep);
  const ok = /^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((p) => /^\d{3}$/.test(p));
  return ok ? Number(parts.join('')) : null;
}

function number(text: string): number | null {
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
