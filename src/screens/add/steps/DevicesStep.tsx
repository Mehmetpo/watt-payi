import { useState, type CSSProperties } from 'react';
import { Check, ChevronRight, Plus, RotateCcw } from 'lucide-react';
import { DEVICE_CATALOG, COMMON_DEVICE_KEYS, DEVICE_CATEGORIES } from '../../../data/deviceCatalog';
import { ApplianceVisual } from '../../../components/ApplianceVisual';
import { useI18n } from '../../../i18n/I18nContext';
import type { DeviceCatalogEntry } from '../../../types/domain';
import { CustomDevices } from './CustomDevices';

export interface DevicesStepProps {
  selected: Set<string>;
  onToggle: (deviceKey: string) => void;
  /** Appliances the household added itself. */
  custom?: DeviceCatalogEntry[];
  onAddCustom?: (name: string, watt: number) => Promise<boolean>;
  onRemoveCustom?: (key: string) => void;
  /** Watt values the user changed earlier; shown instead of the catalog default. */
  wattOverrides: Map<string, number>;
  /** Devices from the last saved bill; the shortcut card only shows when there are any. */
  savedKeys?: string[];
  onUseSaved?: () => void;
  onStartFresh?: () => void;
}

const COMMON_ID = 'common';

export function DevicesStep({ selected, onToggle, wattOverrides, savedKeys = [], onUseSaved, onStartFresh, custom = [], onAddCustom, onRemoveCustom }: DevicesStepProps) {
  const { t, deviceName, number } = useI18n();
  const [categoryId, setCategoryId] = useState(COMMON_ID);
  const findDevice = (key: string) => DEVICE_CATALOG.find((d) => d.key === key) ?? custom.find((d) => d.key === key);

  const categories = [
    // Own appliances sit with the common ones, where they are found again at once.
    { id: COMMON_ID, label: t('devices.common'), keys: [...COMMON_DEVICE_KEYS, ...custom.map((d) => d.key)] },
    ...DEVICE_CATEGORIES.map((c) => ({ id: c.id, label: t(`deviceCategory.${c.id}`), keys: c.keys })),
  ];
  const active = categories.find((c) => c.id === categoryId) ?? categories[0];

  return (
    <div className="devices-step">
      <div className="tile-strip device-cats" role="group" aria-label={t('devices.categories')}>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className="tile"
            aria-pressed={c.id === active.id}
            onClick={(e) => {
              setCategoryId(c.id);
              e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
            }}
          >
            <ApplianceVisual iconKey={findDevice(c.keys[0])?.iconKey ?? 'other'} size={24} imageSize={34} />
            <span>{c.label}</span>
          </button>
        ))}
      </div>

      {savedKeys.length > 0 && (
        <div className="device-saved">
          <button type="button" className="add-row" onClick={onUseSaved}>
            <RotateCcw size={21} strokeWidth={1.8} />
            <span className="add-row-text">
              {t('devices.useSaved')}
              <small>{t('devices.savedIntro', { n: savedKeys.length })}</small>
            </span>
            <span className="add-row-go"><ChevronRight size={18} strokeWidth={2.2} /></span>
          </button>
          <button type="button" className="device-saved-fresh" onClick={onStartFresh}>{t('devices.startFresh')}</button>
        </div>
      )}

      <div className="device-grid" key={active.id}>
        {active.keys.map((key, i) => {
          const device = findDevice(key)!;
          const on = selected.has(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              className={'device-card' + (on ? ' on' : '')}
              style={{ '--i': i } as CSSProperties}
              onClick={() => onToggle(key)}
            >
              <ApplianceVisual iconKey={device.iconKey} size={40} imageSize={58} />
              <span className="device-card-name">{deviceName(device.key, device.name)}</span>
              <span className="device-card-watt">{number(wattOverrides.get(key) ?? device.defaultWatt)} W</span>
              <span className="device-card-mark" aria-hidden="true">
                {on ? <Check size={16} strokeWidth={3} /> : <Plus size={16} strokeWidth={2.2} />}
              </span>
            </button>
          );
        })}
      </div>

      {onAddCustom && onRemoveCustom && <CustomDevices devices={custom} onAdd={onAddCustom} onRemove={onRemoveCustom} />}
    </div>
  );
}
