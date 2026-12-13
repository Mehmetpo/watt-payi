import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { CUSTOM_NAME_MAX, parseCustomDevice } from '../../../lib/customDevices';
import type { DeviceCatalogEntry } from '../../../types/domain';

export interface CustomDevicesProps {
  devices: DeviceCatalogEntry[];
  /** Resolves to false when it couldn't be saved. */
  onAdd: (name: string, watt: number) => Promise<boolean>;
  onRemove: (key: string) => void;
}

/** Adds an appliance the catalogue doesn't list, and removes added ones. */
export function CustomDevices({ devices, onAdd, onRemove }: CustomDevicesProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [watt, setWatt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Key of the appliance whose delete button was tapped once. */
  const [confirming, setConfirming] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const device = parseCustomDevice(name, watt);
    if (!device) return setError(t('custom.invalid'));
    setBusy(true);
    setError(null);
    const saved = await onAdd(device.name, device.watt);
    setBusy(false);
    if (!saved) return setError(t('custom.error'));
    setName('');
    setWatt('');
    setOpen(false);
  }

  return (
    <div className="custom-devices">
      {!open ? (
        <button type="button" className="custom-open" onClick={() => setOpen(true)}>
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          {t('custom.open')}
        </button>
      ) : (
        <form className="custom-form" onSubmit={submit}>
          <label>
            {t('custom.name')}
            <input value={name} placeholder={t('custom.nameHint')} maxLength={CUSTOM_NAME_MAX} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <label>
            {t('custom.watt')}
            <input type="number" inputMode="numeric" placeholder="250" value={watt} onChange={(e) => setWatt(e.target.value)} />
          </label>
          <p className="custom-hint">{t('custom.hint')}</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="custom-actions">
            <button type="button" onClick={() => setOpen(false)}>{t('custom.cancel')}</button>
            <button type="submit" className="primary" disabled={busy}>{t('custom.add')}</button>
          </div>
        </form>
      )}
      {/* Deleting lives with the form: the grid already shows each appliance. */}
      {open && devices.length > 0 && (
        <ul className="custom-list">
          {devices.map((device) => (
            <li key={device.key}>
              <span>{device.name}</span>
              {confirming === device.key ? (
                <button type="button" className="custom-confirm" onClick={() => onRemove(device.key)}>
                  {t('custom.confirmRemove')}
                </button>
              ) : (
                <button type="button" aria-label={t('custom.remove', { name: device.name })} onClick={() => setConfirming(device.key)}>
                  <Trash2 size={16} strokeWidth={1.9} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
