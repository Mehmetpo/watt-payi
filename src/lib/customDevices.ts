import { DEVICE_CATALOG } from '../data/deviceCatalog';
import type { DeviceCatalogEntry } from '../types/domain';

/** An appliance the household added itself: a `user_devices` row with a name instead of a catalogue key. */
export interface CustomDevice {
  id: string;
  name: string;
  watt: number;
}

export const CUSTOM_NAME_MAX = 40;
export const CUSTOM_WATT_MAX = 20000;

const PREFIX = 'custom:';

/** The key it goes by in a bill. Never empty: an empty key marks the "Other" row. */
export const customKey = (id: string): string => PREFIX + id;
export const customId = (key: string): string | null => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : null);

/** Catalogue icon for a billed item: own appliances get the plug, the "Other" row the question mark. */
export const itemIconKey = (key: string | null): string =>
  key && customId(key) ? 'custom' : (DEVICE_CATALOG.find((d) => d.key === key)?.iconKey ?? 'other');

export const customEntry = (device: CustomDevice): DeviceCatalogEntry => ({
  key: customKey(device.id),
  name: device.name,
  defaultWatt: device.watt,
  iconKey: 'custom',
});

/** A typed name and wattage as they will be stored, or null when either is unusable. */
export function parseCustomDevice(name: string, watt: string): { name: string; watt: number } | null {
  const trimmed = name.trim().replace(/\s+/g, ' ').slice(0, CUSTOM_NAME_MAX);
  const value = Math.round(Number(watt));
  return trimmed && value >= 1 && value <= CUSTOM_WATT_MAX ? { name: trimmed, watt: value } : null;
}
