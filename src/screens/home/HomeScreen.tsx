import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, Gauge, LayoutGrid, Lightbulb, Share2, Target, TrendingUp, WifiOff, Zap,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { ApplianceVisual } from '../../components/ApplianceVisual';
import { BillBreakdown } from '../../components/BillBreakdown';
import { BillBreakdownSkeleton } from '../../components/BillBreakdownSkeleton';
import { Sparkline } from '../../components/Sparkline';
import { BillChangeReasons } from '../../components/BillChangeReasons';
import type { ComparableBill } from '../../lib/billChange';
import { compareDeviceSpending, type DeviceDeltaResult } from '../../lib/deviceDelta';
import { useCountUp } from '../../hooks/useCountUp';
import { DEVICE_CATALOG } from '../../data/deviceCatalog';
import { useI18n } from '../../i18n/I18nContext';
import { shareBillBreakdown } from '../../lib/shareBill';
import { Card, CardContent } from '../../components/ui/card';
import { EmptyState } from '../../components/EmptyState';
import { BrandMark } from '../../components/BrandMark';
import type { Bill, BillItem } from '../../types/domain';
import '../../styles/bento.css';
import './HomeScreen.css';

/** How many recent bills feed the sparkline. */
const TREND_WINDOW = 6;

interface TrendBill {
  totalTl: number;
  /** TL per device, keyed by itemId(). */
  devices: Map<string, number>;
}

const itemId = (deviceKey: string | null, deviceName: string) => deviceKey ?? deviceName;

function greetingKey() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'home.morning';
  return hour >= 12 && hour < 18 ? 'home.day' : 'home.evening';
}

export function HomeScreen() {
  const { t, lang, number, percent, period, deviceName } = useI18n();
  const [latestBill, setLatestBill] = useState<Bill | null>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  /** Newest first; [0] is the latest bill. */
  const [trend, setTrend] = useState<TrendBill[]>([]);
  /** The latest bill and the one before it, as far as they can be compared. */
  const [compare, setCompare] = useState<[ComparableBill, ComparableBill] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [deviceDelta, setDeviceDelta] = useState<DeviceDeltaResult | null>(null);
  const [aiTip, setAiTip] = useState<string | null>(null);
  const [budgetTl, setBudgetTl] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: profile } = await supabase.from('profiles').select('budget_tl').single();
      setBudgetTl(profile?.budget_tl ?? null);

      const { data: bills, error: billsError } = await supabase
        .from('bills')
        .select('id, period_month, total_tl, rate_tl_per_kwh, photo_url, ai_tip, kwh, period_days')
        .order('period_month', { ascending: false })
        .limit(TREND_WINDOW);

      if (billsError) throw billsError;

      if (bills && bills.length > 0) {
        const [latest, previous] = bills;
        setLatestBill({
          id: latest.id,
          periodMonth: latest.period_month,
          totalTl: latest.total_tl,
          rateTlPerKwh: latest.rate_tl_per_kwh,
          photoUrl: latest.photo_url,
        });
        setAiTip(latest.ai_tip ?? null);
        const comparable = (b: typeof latest) => ({ totalTl: b.total_tl, kwh: b.kwh, periodDays: b.period_days });
        setCompare(previous ? [comparable(latest), comparable(previous)] : null);

        const { data: billItems, error: itemsError } = await supabase
          .from('bill_items')
          .select('id, bill_id, device_key, device_name, watt, hours_per_week, monthly_kwh_raw, calibrated_tl, pct_share')
          .in('bill_id', bills.map((b) => b.id));

        if (itemsError) throw itemsError;

        setTrend(
          bills.map((b) => ({
            totalTl: b.total_tl,
            devices: new Map(
              (billItems ?? [])
                .filter((row) => row.bill_id === b.id)
                .map((row) => [itemId(row.device_key, row.device_name), row.calibrated_tl])
            ),
          }))
        );

        const latestItems = (billItems ?? []).filter((row) => row.bill_id === latest.id);
        setItems(
          latestItems.map((row) => ({
            id: row.id,
            deviceKey: row.device_key,
            deviceName: row.device_name,
            watt: row.watt,
            hoursPerWeek: row.hours_per_week,
            monthlyKwhRaw: row.monthly_kwh_raw,
            calibratedTl: row.calibrated_tl,
            pctShare: row.pct_share,
          }))
        );

        if (previous) {
          const previousItems = (billItems ?? []).filter((row) => row.bill_id === previous.id);
          setDeviceDelta(
            compareDeviceSpending(
              latestItems
                .filter((row) => row.device_key)
                .map((row) => ({ key: row.device_key!, name: deviceName(row.device_key, row.device_name), tl: row.calibrated_tl })),
              previousItems
                .filter((row) => row.device_key)
                .map((row) => ({ key: row.device_key!, name: deviceName(row.device_key, row.device_name), tl: row.calibrated_tl }))
            )
          );
        } else {
          setDeviceDelta(null);
        }
      } else {
        setLatestBill(null);
      }
    } catch (err) {
      console.error('HomeScreen: fatura verileri yüklenemedi', err);
      setError(t('home.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t, deviceName]);

  useEffect(() => {
    load();
  }, [load]);

  const iconByKey = (key: string | null) => (key ? DEVICE_CATALOG.find((d) => d.key === key)?.iconKey ?? 'other' : 'other');

  const sortedItems = useMemo(() => [...items].sort((a, b) => b.calibratedTl - a.calibratedTl), [items]);
  const selectedItem = items.find((it) => itemId(it.deviceKey, it.deviceName) === selected) ?? null;

  // Everything in the bento grid follows the selected tile (whole bill or one device).
  const amountIn = (b: TrendBill) => (selectedItem ? b.devices.get(selected!) : b.totalTl);
  const currentTl = selectedItem ? selectedItem.calibratedTl : latestBill?.totalTl ?? 0;
  const previousTl = trend[1] ? amountIn(trend[1]) ?? null : null;
  const diffTl = previousTl !== null ? currentTl - previousTl : null;
  const diffPct = previousTl ? (diffTl! / previousTl) * 100 : null;
  const points = trend.map((b) => amountIn(b) ?? 0).reverse();
  const rate = latestBill?.rateTlPerKwh || null;
  const kwh = rate ? currentTl / rate : null;
  const shownTotal = useCountUp(Math.round(currentTl));

  const budgetState =
    latestBill && budgetTl ? (latestBill.totalTl > budgetTl ? 'over' : latestBill.totalTl >= budgetTl * 0.8 ? 'warn' : 'ok') : null;

  function deviceDiff(item: BillItem): number | null {
    const before = trend[1]?.devices.get(itemId(item.deviceKey, item.deviceName));
    return before === undefined ? null : Math.round(item.calibratedTl - before);
  }

  function fourthStat() {
    if (selectedItem) {
      return (
        <div className="stat-card">
          <span className="stat-card-label"><Target size={17} strokeWidth={1.8} />{t('home.share')}</span>
          <strong>{percent(selectedItem.pctShare.toFixed(0))}</strong>
          <span className="stat-card-note">{t('home.ofBill')}</span>
        </div>
      );
    }
    if (budgetState && budgetTl && latestBill) {
      return (
        <div className="stat-card">
          <span className="stat-card-label"><Target size={17} strokeWidth={1.8} />{t('home.budget')}</span>
          <strong>{percent(Math.round((latestBill.totalTl / budgetTl) * 100))}</strong>
          <span className={'stat-card-note ' + (budgetState === 'ok' ? 'good' : budgetState)}>
            {budgetState === 'over'
              ? t('home.budgetOver', { amount: number(Math.ceil(latestBill.totalTl - budgetTl)) })
              : t(budgetState === 'warn' ? 'home.budgetWarn' : 'home.budgetOk')}
          </span>
        </div>
      );
    }
    return (
      <div className="stat-card">
        <span className="stat-card-label"><Target size={17} strokeWidth={1.8} />{t('home.unitPriceLabel')}</span>
        <strong>{rate ? <>{number(rate, { maximumFractionDigits: 2 })} <small>TL</small></> : '–'}</strong>
        <span className="stat-card-note">{t('home.perKwh')}</span>
      </div>
    );
  }

  return (
    <div className="home-shell">
      <header className="home-head" data-splash-busy={loading}>
        <span className="home-mark" data-splash-target><BrandMark size={30} /></span>
        <span className="home-greeting">{t(greetingKey())}</span>
        <h1>{t('home.title')}</h1>
        <span className="home-period">{latestBill ? period(latestBill.periodMonth) : t('home.thisMonth')}</span>
      </header>

      {loading ? (
        <Card>
          <CardContent>
            <BillBreakdownSkeleton />
          </CardContent>
        </Card>
      ) : error ? (
        <Card className="home-card-anim">
          <CardContent className="home-empty">
            <div className="empty-icon-badge home-error-icon">
              <WifiOff size={26} strokeWidth={1.6} />
            </div>
            <p>{error}</p>
            <button type="button" className="home-retry-btn" onClick={load}>
              {t('home.retry')}
            </button>
          </CardContent>
        </Card>
      ) : !latestBill ? (
        <Card className="home-card-anim">
          <CardContent className="home-empty">
            <EmptyState
              icon={<Zap size={26} strokeWidth={1.6} />}
              message={t('home.emptyMessage')}
              actionTo="/add"
              actionLabel={t('home.emptyAction')}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="tile-strip" role="group" aria-label={t('home.filterAria')}>
            <button type="button" className="tile" aria-pressed={!selectedItem} onClick={() => setSelected(null)}>
              <LayoutGrid size={24} strokeWidth={2} />
              <span>{t('home.all')}</span>
            </button>
            {sortedItems.map((it) => {
              const id = itemId(it.deviceKey, it.deviceName);
              return (
                <button
                  key={id}
                  type="button"
                  className="tile"
                  aria-pressed={id === selected}
                  onClick={() => setSelected(id)}
                >
                  <ApplianceVisual iconKey={iconByKey(it.deviceKey)} size={24} imageSize={34} />
                  <span>{deviceName(it.deviceKey, it.deviceName)}</span>
                </button>
              );
            })}
          </div>

          <div className="bento home-card-anim">
            <div className="stat-card stat-card--chart">
              <span className="stat-card-label"><Zap size={17} className="stat-card-lime" fill="currentColor" strokeWidth={0} />{t('home.spend')}</span>
              <strong>{selectedItem && '≈'}{number(shownTotal)} <small>TL</small></strong>
              <span className="stat-card-note">{period(latestBill.periodMonth)}</span>
              <Sparkline points={points} />
            </div>

            <div className="stat-card stat-card--glow">
              <span className="stat-card-label"><TrendingUp size={17} className="stat-card-lime" strokeWidth={2.2} />{t('home.change')}</span>
              <div className="stat-card-row">
                <strong>
                  {diffTl === null ? '–' : <>{diffTl > 0 ? '+' : ''}{number(Math.round(diffTl))} <small>TL</small></>}
                </strong>
                {diffPct !== null && (
                  <span className={'delta-pill' + (diffPct > 0 ? ' up' : '')}>
                    {percent(Math.abs(diffPct).toFixed(0))}
                    {diffPct > 0 ? <ArrowUp size={12} strokeWidth={3} /> : <ArrowDown size={12} strokeWidth={3} />}
                  </span>
                )}
              </div>
              <span className="stat-card-note">{t(diffTl === null ? 'home.noPrevious' : 'home.vsPrevious')}</span>
            </div>

            <div className="stat-card">
              <span className="stat-card-label"><Gauge size={17} strokeWidth={1.8} />{t('home.usage')}</span>
              <strong>{kwh === null ? '–' : <>{number(Math.round(kwh))} <small>kWh</small></>}</strong>
              <span className="stat-card-note">
                {selectedItem || !rate
                  ? t('home.estimated')
                  : t('home.unitPrice', { rate: number(rate, { maximumFractionDigits: 2 }) })}
              </span>
            </div>

            {fourthStat()}
          </div>

          {!selectedItem && compare && <BillChangeReasons current={compare[0]} previous={compare[1]} />}

          <section className="home-section">
            <h2>{t('home.devices')}</h2>
            <div className="home-devices home-scroll">
              {sortedItems.map((it, i) => {
                const name = deviceName(it.deviceKey, it.deviceName);
                // Only shown when it actually moved since last month.
                const diff = Math.round(deviceDiff(it) ?? 0);
                const DiffIcon = diff > 0 ? ArrowUp : ArrowDown;
                return (
                  <Link
                    key={itemId(it.deviceKey, it.deviceName)}
                    to={`/history/${latestBill.id}`}
                    className="home-device"
                    style={{ '--i': i } as CSSProperties}
                    aria-label={[
                      t('home.deviceDetail', { name }),
                      diff > 0 ? t('home.deviceUp', { name, amount: diff }) : '',
                      diff < 0 ? t('home.deviceDown', { name, amount: -diff }) : '',
                    ].filter(Boolean).join('. ')}
                  >
                    <ApplianceVisual iconKey={iconByKey(it.deviceKey)} size={40} imageSize={58} />
                    <span className="home-device-name">{name}</span>
                    <span className="home-device-tl">≈{number(Math.round(it.calibratedTl))} TL</span>
                    {diff !== 0 && (
                      <span className={'home-device-trend ' + (diff > 0 ? 'up' : 'down')}>
                        <DiffIcon size={13} strokeWidth={2.6} aria-hidden="true" />
                        {number(Math.abs(diff))} TL
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>

          {aiTip && (
            <Card className="home-card-anim home-tip-card">
              <CardContent className="home-tip">
                <div className="home-tip-icon">
                  <Lightbulb size={18} strokeWidth={1.7} />
                </div>
                <p>{aiTip}</p>
              </CardContent>
            </Card>
          )}

          <section>
            <div className="home-section-head">
              <h2>{t('home.breakdown')}</h2>
              <button
                type="button"
                className="home-share-btn"
                aria-label={t('share.aria')}
                onClick={() =>
                  shareBillBreakdown(
                    period(latestBill.periodMonth),
                    latestBill.totalTl,
                    items.map((it) => ({ ...it, deviceName: deviceName(it.deviceKey, it.deviceName) })),
                    lang,
                  )
                }
              >
                <Share2 size={18} strokeWidth={1.8} />
              </button>
            </div>
            <Card className="home-card-anim">
              <CardContent>
                <BillBreakdown totalTl={latestBill.totalTl} items={items} iconKeyFor={iconByKey} showTotal={false} />
                {deviceDelta && (deviceDelta.increased || deviceDelta.decreased) && (
                  <div className="home-device-delta">
                    {deviceDelta.increased && (
                      <span className="up">
                        {t('home.deviceUp', { name: deviceDelta.increased.name, amount: Math.round(deviceDelta.increased.deltaTl) })}
                      </span>
                    )}
                    {deviceDelta.decreased && (
                      <span className="down">
                        {t('home.deviceDown', { name: deviceDelta.decreased.name, amount: Math.round(Math.abs(deviceDelta.decreased.deltaTl)) })}
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
