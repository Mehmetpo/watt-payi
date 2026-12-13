import { useState, type CSSProperties } from 'react';
import { ApplianceVisual } from './ApplianceVisual';
import { useCountUp } from '../hooks/useCountUp';
import type { BillItem } from '../types/domain';
import { donutSegmentGradient } from '../lib/donutGradient';
import { useI18n } from '../i18n/I18nContext';
import './BillBreakdown.css';

const CAT_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)',
];

/** Angular gap between donut segments, in % of the full circle. Applied only when >1 segment. */
const DONUT_GAP_PCT = 1.4;

export interface BillBreakdownProps {
  totalTl: number;
  items: Pick<BillItem, 'deviceKey' | 'deviceName' | 'calibratedTl' | 'pctShare'>[];
  iconKeyFor: (deviceKey: string | null) => string;
  /** Hide the total figure next to the donut — for screens (Home) that already lead with it. */
  showTotal?: boolean;
}

export function BillBreakdown({ totalTl, items, iconKeyFor, showTotal = true }: BillBreakdownProps) {
  const { t, number, percent, deviceName } = useI18n();
  const nameOf = (item: { deviceKey: string | null; deviceName: string }) =>
    deviceName(item.deviceKey, item.deviceName);
  const [active, setActive] = useState<number | null>(null);
  const sorted = [...items].sort((a, b) => b.calibratedTl - a.calibratedTl);
  const top = sorted[0];
  const totalDisplay = useCountUp(Math.round(totalTl));

  let acc = 0;
  const arcs = sorted.map((item, i) => {
    const start = acc;
    acc += item.pctShare;
    return { ...item, start, end: acc, color: CAT_COLORS[i % CAT_COLORS.length] };
  });

  function toggle(i: number) {
    setActive((prev) => (prev === i ? null : i));
  }

  return (
    <div>
      <div className={'breakdown-summary' + (showTotal ? '' : ' breakdown-summary--donut-only')}>
        <div className="breakdown-donut">
          {arcs.length === 0 && <div className="breakdown-donut-seg" style={{ background: 'var(--surface-sunken)' }} />}
          {arcs.map((a, i) => (
            <div
              key={a.deviceKey ?? a.deviceName}
              className={'breakdown-donut-seg' + (active !== null && active !== i ? ' dim' : '')}
              style={{
                background: donutSegmentGradient(
                  a.start,
                  a.end,
                  a.color,
                  arcs.length > 1 ? DONUT_GAP_PCT : 0
                ),
              }}
              onClick={() => toggle(i)}
            />
          ))}
          {top && (
            <div className="breakdown-donut-center" style={{ color: CAT_COLORS[0] }}>
              <ApplianceVisual iconKey={iconKeyFor(top.deviceKey)} size={20} imageSize={30} />
              <span className="breakdown-donut-top-name">{nameOf(top)}</span>
              <span className="breakdown-donut-top-pct mono">{percent(top.pctShare.toFixed(0))}</span>
            </div>
          )}
        </div>
        {showTotal && (
          <div className="breakdown-total mono">
            {number(totalDisplay)}
            <span>TL</span>
          </div>
        )}
      </div>

      <div className="breakdown-list">
        {arcs.map((item, i) => (
          <div
            className={'breakdown-row' + (active !== null && active !== i ? ' dim' : '')}
            key={item.deviceKey ?? item.deviceName}
            style={{ '--i': i } as CSSProperties}
            onClick={() => toggle(i)}
          >
            <div
              className="breakdown-icon"
              style={{ background: `color-mix(in srgb, ${item.color} 15%, transparent)`, color: item.color }}
            >
              <ApplianceVisual iconKey={iconKeyFor(item.deviceKey)} size={16} imageSize={24} />
            </div>
            <div className="breakdown-main">
              <div className="breakdown-top">
                <span className="breakdown-name">{nameOf(item)}</span>
                <span className="breakdown-amount mono">
                  ≈{number(Math.round(item.calibratedTl))} TL
                  <small>{percent(item.pctShare.toFixed(0))}</small>
                </span>
              </div>
              <div className="breakdown-track">
                <div
                  className="breakdown-fill"
                  style={{ transform: `scaleX(${item.pctShare / 100})`, background: item.color }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      {items.length > 0 && <p className="breakdown-note">{t('result.estimate')}</p>}
    </div>
  );
}
