import { useEffect, useRef } from 'react';
import { ApplianceVisual } from '../../../components/ApplianceVisual';
import { Slider } from '../../../components/ui/slider';
import { useI18n } from '../../../i18n/I18nContext';
import { deviceKwh, type DeviceUsage } from '../../../lib/calc';
import type { DeviceCatalogEntry } from '../../../types/domain';
import { CYCLE_HOURS, defaultHoursPerWeek } from '../../../data/deviceCatalog';
import { PROGRAMS } from '../../../lib/programs';

const HOURS_IN_WEEK = 168;
const HOUR_PRESETS = [
  { labelKey: 'usage.preset.none', hours: 0 },
  { labelKey: 'usage.preset.low', hours: 7 },
  { labelKey: 'usage.preset.mid', hours: 21 },
  { labelKey: 'usage.preset.high', hours: 56 },
  { labelKey: 'usage.preset.always', hours: HOURS_IN_WEEK },
];
const MAX_CYCLES = 21;
const CYCLE_PRESETS = [0, 1, 3, 5, 7];
const MAX_QUANTITY = 10;
const MAX_LAMPS = 60;
/** The dial is a 270-degree arc: 75 of the circle's 100 path units. */
const DIAL_ARC = 75;

export interface UsageStepProps {
  devices: DeviceCatalogEntry[];
  /** Which device is on screen. */
  index: number;
  onIndexChange: (index: number) => void;
  usageByKey: Map<string, DeviceUsage>;
  overridesByKey: Map<string, number>;
  onChange: (key: string, patch: Partial<DeviceUsage>) => void;
  /** Appliances whose hours come from another season's bill. */
  staleKeys?: ReadonlySet<string>;
  copiedFrom?: string | null;
  onConfirm?: (key: string) => void;
}

export function UsageStep({ devices, index, onIndexChange, usageByKey, overridesByKey, onChange, staleKeys, copiedFrom, onConfirm }: UsageStepProps) {
  const { t, deviceName, number, period } = useI18n();
  const stripRef = useRef<HTMLDivElement>(null);
  const device = devices[Math.min(index, devices.length - 1)];
  const deviceKey = device?.key;

  // Keep the current device's thumbnail in view as the footer button walks through them.
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && thumb) strip.scrollLeft = thumb.offsetLeft - (strip.clientWidth - thumb.clientWidth) / 2;
  }, [deviceKey]);

  if (!device) return null;

  const name = deviceName(device.key, device.name);
  const defaultWatt = overridesByKey.get(device.key) ?? device.defaultWatt;
  const usage = usageByKey.get(device.key) ?? { key: device.key, watt: defaultWatt, hoursPerWeek: defaultHoursPerWeek(device.key) };
  const estimateKwh = Math.round(deviceKwh(usage));
  // Washing machines and the like are asked in washes a week, not hours.
  const cycleHours = CYCLE_HOURS[device.key];
  const unit = cycleHours ?? 1;
  const amount = cycleHours ? Math.round((usage.hoursPerWeek / cycleHours) * 10) / 10 : usage.hoursPerWeek;
  const max = cycleHours ? MAX_CYCLES : HOURS_IN_WEEK;
  const fill = Math.min(1, amount / max) * DIAL_ARC;
  const quantity = usage.quantity ?? 1;
  const lamps = device.key === 'lighting';
  const maxQuantity = lamps ? MAX_LAMPS : MAX_QUANTITY;
  const programs = PROGRAMS[device.key];
  const presets = cycleHours
    ? CYCLE_PRESETS.map((n) => ({ label: n === 0 ? t('usage.preset.none') : number(n), value: n }))
    : HOUR_PRESETS.map((p) => ({ label: t(p.labelKey), value: p.hours }));

  return (
    <div>
      <div className="tile-strip" role="group" aria-label={t('usage.devices')} ref={stripRef}>
        {devices.map((d, i) => (
          <button
            key={d.key}
            type="button"
            className="tile"
            aria-pressed={d.key === device.key}
            onClick={() => onIndexChange(i)}
          >
            <ApplianceVisual iconKey={d.iconKey} size={24} imageSize={34} />
            <span>{deviceName(d.key, d.name)}</span>
            {(usageByKey.get(d.key)?.hoursPerWeek ?? 0) > 0 && <i className="usage-set" />}
          </button>
        ))}
      </div>

      <div className="usage-panel" key={device.key}>
        {staleKeys?.has(device.key) && copiedFrom && (
          <div className="usage-stale" role="status">
            <p>{t('usage.stale', { month: period(copiedFrom) })}</p>
            <button type="button" onClick={() => onConfirm?.(device.key)}>{t('usage.staleKeep')}</button>
          </div>
        )}

        <div className="usage-dial">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <defs>
              <linearGradient id="usage-dial-fill" x1="1" y1=".5" x2="0" y2=".5">
                <stop offset="0" stopColor="var(--accent-blue)" />
                <stop offset=".6" stopColor="var(--accent)" />
              </linearGradient>
            </defs>
            <circle className="usage-dial-track" cx="100" cy="100" r="95" pathLength={100} strokeDasharray={`${DIAL_ARC} 100`} />
            {fill > 0 && (
              <circle className="usage-dial-fill" cx="100" cy="100" r="95" pathLength={100} strokeDasharray={`${fill} 100`} />
            )}
          </svg>
          <ApplianceVisual iconKey={device.iconKey} size={48} imageSize={84} />
        </div>
        <p className="usage-hours mono">
          {number(amount)} <small>{t(cycleHours ? 'usage.washesPerWeek' : 'usage.perWeek')}</small>
        </p>
        <p className="usage-estimate">{t('usage.estimate', { kwh: number(estimateKwh) })}</p>

        <Slider
          className="usage-slider"
          aria-label={t(cycleHours ? 'usage.washesAria' : 'usage.hoursAria', { name })}
          min={0}
          max={max}
          step={cycleHours ? 1 : 0.5}
          value={[amount]}
          onValueChange={(v) => onChange(device.key, { hoursPerWeek: (Array.isArray(v) ? v[0] : v) * unit })}
        />

        <div className="usage-levels">
          {presets.map((preset) => (
            <button
              type="button"
              key={preset.value}
              className="usage-level"
              aria-pressed={amount === preset.value}
              onClick={() => onChange(device.key, { hoursPerWeek: preset.value * unit })}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {programs && (
          <div className="usage-programs" role="group" aria-label={t(lamps ? 'usage.lampType' : 'usage.program')}>
            {programs.map((program) => (
              <button
                type="button"
                key={program.id}
                aria-pressed={usage.watt === program.watt}
                onClick={() => onChange(device.key, { watt: program.watt })}
              >
                {t(`program.${program.id}`)}
              </button>
            ))}
          </div>
        )}

        <div className="usage-watt">
          {t(lamps ? 'usage.lamps' : 'usage.quantity')}
          <div className="usage-qty">
            <button type="button" aria-label={t('usage.quantityLess', { name })} disabled={quantity <= 1} onClick={() => onChange(device.key, { quantity: quantity - 1 })}>
              −
            </button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label={t('usage.quantityMore', { name })} disabled={quantity >= maxQuantity} onClick={() => onChange(device.key, { quantity: quantity + 1 })}>
              +
            </button>
          </div>
        </div>

        <label className="usage-watt">
          {t('usage.power')}
          <input
            type="number"
            inputMode="numeric"
            aria-label={t('usage.wattAria', { name })}
            value={usage.watt || ''}
            // Whole watts only: the column is an integer.
            onChange={(e) => onChange(device.key, { watt: Math.max(0, Math.round(Number(e.target.value))) })}
          />
          <span>W</span>
        </label>
      </div>
    </div>
  );
}
