import { useEffect, useRef } from 'react';
import { ApplianceVisual } from '../../../components/ApplianceVisual';
import { Slider } from '../../../components/ui/slider';
import { useI18n } from '../../../i18n/I18nContext';
import { deviceKwh, type DeviceUsage } from '../../../lib/calc';
import type { DeviceCatalogEntry } from '../../../types/domain';
import { defaultHoursPerWeek } from '../../../data/deviceCatalog';

const HOURS_IN_WEEK = 168;
const HOUR_PRESETS = [
  { labelKey: 'usage.preset.none', hours: 0 },
  { labelKey: 'usage.preset.low', hours: 7 },
  { labelKey: 'usage.preset.mid', hours: 21 },
  { labelKey: 'usage.preset.high', hours: 56 },
  { labelKey: 'usage.preset.always', hours: HOURS_IN_WEEK },
];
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
}

export function UsageStep({ devices, index, onIndexChange, usageByKey, overridesByKey, onChange }: UsageStepProps) {
  const { t, deviceName, number } = useI18n();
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
  const fill = (usage.hoursPerWeek / HOURS_IN_WEEK) * DIAL_ARC;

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
          {number(usage.hoursPerWeek)} <small>{t('usage.perWeek')}</small>
        </p>
        <p className="usage-estimate">{t('usage.estimate', { kwh: number(estimateKwh) })}</p>

        <Slider
          className="usage-slider"
          aria-label={t('usage.hoursAria', { name })}
          min={0}
          max={HOURS_IN_WEEK}
          step={0.5}
          value={[usage.hoursPerWeek]}
          onValueChange={(v) => onChange(device.key, { hoursPerWeek: Array.isArray(v) ? v[0] : v })}
        />

        <div className="usage-levels">
          {HOUR_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.labelKey}
              className="usage-level"
              aria-pressed={usage.hoursPerWeek === preset.hours}
              onClick={() => onChange(device.key, { hoursPerWeek: preset.hours })}
            >
              {t(preset.labelKey)}
            </button>
          ))}
        </div>

        <label className="usage-watt">
          {t('usage.power')}
          <input
            type="number"
            inputMode="numeric"
            aria-label={t('usage.wattAria', { name })}
            value={usage.watt}
            onChange={(e) => onChange(device.key, { watt: Number(e.target.value) })}
          />
          <span>W</span>
        </label>
      </div>
    </div>
  );
}
