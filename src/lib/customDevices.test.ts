import { describe, it, expect } from 'vitest';
import { customId, customKey, parseCustomDevice } from './customDevices';

describe('custom devices', () => {
  it('round-trips the key and leaves catalogue keys alone', () => {
    expect(customId(customKey('abc'))).toBe('abc');
    expect(customId('fridge')).toBeNull();
  });

  it('tidies the name and rounds the watts', () => {
    expect(parseCustomDevice('  Akvaryum   pompası ', '12.6')).toEqual({ name: 'Akvaryum pompası', watt: 13 });
  });

  it('refuses an empty name or an impossible wattage', () => {
    expect(parseCustomDevice('   ', '100')).toBeNull();
    expect(parseCustomDevice('Pompa', '')).toBeNull();
    expect(parseCustomDevice('Pompa', '0')).toBeNull();
    expect(parseCustomDevice('Pompa', '50000')).toBeNull();
  });
});
