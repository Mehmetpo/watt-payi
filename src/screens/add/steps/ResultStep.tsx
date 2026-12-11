import { useMemo, type CSSProperties } from 'react';
import { calculateBreakdown, type DeviceCorrection, type DeviceUsage } from '../../../lib/calc';
import { Receipt, Zap } from 'lucide-react';
import { ApplianceVisual } from '../../../components/ApplianceVisual';
import { DEVICE_CATALOG, COMMON_DEVICE_KEYS } from '../../../data/deviceCatalog';
import { useI18n } from '../../../i18n/I18nContext';

const NUDGE_THRESHOLD_PCT = 5;
/** Lime fading step by step, so the bar reads as one family instead of a rainbow. */
const shade = (rank: number) => Math.max(0.16, 0.95 * 0.66 ** rank);

export interface ResultStepProps {
  billTl: number;
  ratePerKwh: number;
  kwh?: number;
  periodDays?: number;
  devices: DeviceUsage[];
  corrections: DeviceCorrection[];
  learning: boolean;
  selectedKeys: Set<string>;
  onAddDevice: (key: string) => void;
}

export function ResultStep({
  billTl,
  ratePerKwh,
  kwh,
  periodDays,
  devices,
  corrections,
  learning,
  selectedKeys,
  onAddDevice,
}: ResultStepProps) {
  const { t, deviceName, number, percent } = useI18n();
  const result = useMemo(
    () => calculateBreakdown(devices, { billTl, ratePerKwh, kwh, periodDays }, corrections),
    [devices, billTl, ratePerKwh, kwh, periodDays, corrections]
  );

  const nameByKey = (key: string) => deviceName(key, DEVICE_CATALOG.find((d) => d.key === key)?.name ?? key);
  const iconByKey = (key: string | null) => (key ? DEVICE_CATALOG.find((d) => d.key === key)?.iconKey ?? 'other' : 'other');

  const adjustedCount = corrections.filter((c) => c.confidence > 0 && Math.abs(c.factor - 1) > 0.05).length;

  const insight =
    result.totalRawKwh === 0 && result.otherTl === 0
      ? t('result.noDevices')
      : result.otherPct > 1
        ? t('result.insightOther', { explained: Math.round(100 - result.otherPct), other: Math.round(result.otherPct) })
        : result.calcRatio > 0.95
          ? t('result.insightOver')
          : t('result.insightFull');

  const missingCommon = COMMON_DEVICE_KEYS.filter((key) => !selectedKeys.has(key))
    .map((key) => DEVICE_CATALOG.find((d) => d.key === key))
    .filter((d): d is (typeof DEVICE_CATALOG)[number] => Boolean(d))
    .slice(0, 3);
  const showNudge = result.otherPct > NUDGE_THRESHOLD_PCT && missingCommon.length > 0;

  const ranked = result.items
    .filter((item) => item.calibratedTl > 0)
    .sort((a, b) => b.calibratedTl - a.calibratedTl);
  const top = ranked[0];
  const hasOther = result.otherTl > 1;
  const tl = (n: number) => number(Math.round(n));
  const pct = (n: number) => percent(n.toFixed(0));

  if (learning) {
    return (
      <div className="result-learning">
        <div className="result-learning-dots">
          <span />
          <span />
          <span />
        </div>
        <p>{t('result.learning')}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="bento result-in">
        <div className="stat-card">
          <span className="stat-card-label"><Receipt size={17} strokeWidth={1.8} />{t('result.total')}</span>
          <strong>{tl(billTl)} <small>TL</small></strong>
          <span className="stat-card-note">{t('devices.selectedCount', { n: ranked.length })}</span>
        </div>
        {top && (
          <div className="stat-card stat-card--glow">
            <span className="stat-card-label"><Zap size={17} className="stat-card-lime" fill="currentColor" strokeWidth={0} />{t('result.topSpender')}</span>
            <div className="stat-card-row">
              <strong>{tl(top.calibratedTl)} <small>TL</small></strong>
              <span className="delta-pill">{pct(top.pctShare)}</span>
            </div>
            <span className="stat-card-note result-top-name">
              <ApplianceVisual iconKey={iconByKey(top.key)} size={20} imageSize={32} />
              {nameByKey(top.key)}
            </span>
          </div>
        )}
      </div>

      <section className="result-section">
        <h2>{t('result.devices')}</h2>
        <div className="result-bar" aria-hidden="true">
          {ranked.map((item, i) => (
            <span key={item.key} style={{ flexGrow: item.pctShare, opacity: shade(i) }} />
          ))}
          {hasOther && <span className="other" style={{ flexGrow: result.otherPct }} />}
        </div>
        <ul className="result-list">
          {ranked.map((item, i) => (
            <li key={item.key} className="result-in" style={{ '--i': i + 1 } as CSSProperties}>
              <ApplianceVisual iconKey={iconByKey(item.key)} size={24} imageSize={38} />
              <span className="result-name">{nameByKey(item.key)}<small>{pct(item.pctShare)}</small></span>
              <strong>{tl(item.calibratedTl)} <small>TL</small></strong>
            </li>
          ))}
          {hasOther && (
            <li className="result-in" style={{ '--i': ranked.length + 1 } as CSSProperties}>
              <i className="result-dot" aria-hidden="true" />
              <span className="result-name">{deviceName(null, '')}<small>{pct(result.otherPct)}</small></span>
              <strong>{tl(result.otherTl)} <small>TL</small></strong>
            </li>
          )}
        </ul>
      </section>

      {showNudge && (
        <>
          <p className="result-note">{t('result.nudge', { pct: Math.round(result.otherPct) })}</p>
          <div className="result-nudge-chips">
            {missingCommon.map((device) => (
              <button type="button" key={device.key} className="result-nudge-chip" onClick={() => onAddDevice(device.key)}>
                {deviceName(device.key, device.name)}
              </button>
            ))}
          </div>
        </>
      )}
      {!showNudge && <p className="result-note">{insight}</p>}
      {adjustedCount > 0 && <p className="result-note">{t('result.adjusted', { n: adjustedCount })}</p>}
    </div>
  );
}
