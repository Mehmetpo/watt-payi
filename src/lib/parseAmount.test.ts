import { describe, expect, it } from 'vitest';
import { parseAmount } from './parseAmount';

describe('parseAmount', () => {
  it('reads grouped Turkish and English amounts', () => {
    expect(parseAmount('1.842,50', '.')).toBe(1842.5);
    expect(parseAmount('1,842.50', ',')).toBe(1842.5);
    expect(parseAmount('1.842.500', '.')).toBe(1842500);
    expect(parseAmount('1.842', '.')).toBe(1842);
  });

  it('keeps plain decimals', () => {
    expect(parseAmount('842,50', '.')).toBe(842.5);
    expect(parseAmount('842.50', '.')).toBe(842.5);
    expect(parseAmount('0,125', '.')).toBe(0.125);
    expect(parseAmount('2.590')).toBe(2.59);
    expect(parseAmount('245,123', '.')).toBe(245.123);
    expect(parseAmount('900,', '.')).toBe(900);
    expect(parseAmount('', '.')).toBe(0);
  });

  it('rejects text that is not a number', () => {
    expect(parseAmount('1,2,3', '.')).toBeNull();
    expect(parseAmount('18.42,50', '.')).toBeNull();
    expect(parseAmount('.', '.')).toBeNull();
  });
});
