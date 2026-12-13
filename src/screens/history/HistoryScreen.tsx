import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronRight, FileClock, TrendingUp, WifiOff } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { detectRisingDevices, type BillWithItems } from '../../lib/trends';
import { monthSlots, summarizeBills } from '../../lib/billStats';
import { useI18n } from '../../i18n/I18nContext';
import { Skeleton } from '../../components/ui/skeleton';
import { EmptyState } from '../../components/EmptyState';
import '../../styles/bento.css';
import './HistoryScreen.css';

interface BillRow {
  id: string;
  period_month: string;
  total_tl: number;
}

/** Rising devices listed before collapsing the rest into a count. */
const RISING_SHOWN = 3;

/** Months shown in the chart. */
const CHART_MONTHS = 6;

export function HistoryScreen() {
  const { t, lang, number, percent, period, deviceName } = useI18n();
  const [bills, setBills] = useState<BillRow[]>([]);
  const [rising, setRising] = useState<{ deviceName: string; months: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Month tapped in the chart; the newest bill until then. */
  const [picked, setPicked] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: billRows, error: billsError } = await supabase
        .from('bills')
        .select('id, period_month, total_tl')
        .order('period_month', { ascending: false });

      if (billsError) throw billsError;

      setBills(billRows ?? []);

      if (billRows && billRows.length >= 3) {
        const { data: itemRows, error: itemsError } = await supabase
          .from('bill_items')
          .select('bill_id, device_key, device_name, calibrated_tl')
          .in('bill_id', billRows.map((b) => b.id));

        if (itemsError) throw itemsError;

        const billsWithItems: BillWithItems[] = billRows.map((b) => ({
          periodMonth: b.period_month,
          items: (itemRows ?? [])
            .filter((i) => i.bill_id === b.id)
            .map((i) => ({ deviceKey: i.device_key, deviceName: deviceName(i.device_key, i.device_name), calibratedTl: i.calibrated_tl })),
        }));

        setRising(detectRisingDevices(billsWithItems));
      } else {
        setRising([]);
      }
    } catch (err) {
      console.error('HistoryScreen: geçmiş faturalar yüklenemedi', err);
      setError(t('history.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t, deviceName]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = summarizeBills(bills);
  const slots = monthSlots(bills, CHART_MONTHS);
  const maxTotal = Math.max(1, ...slots.map((s) => s.bill?.total_tl ?? 0));
  const shown = bills.find((b) => b.period_month === picked) ?? bills[0];
  const before = shown ? bills[bills.indexOf(shown) + 1] : undefined;
  const change = before ? ((shown.total_tl - before.total_tl) / before.total_tl) * 100 : null;
  const shortMonth = (iso: string) =>
    new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'tr-TR', { month: 'short', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 7)}-15T00:00:00Z`));
  const years = [...new Set(bills.map((b) => b.period_month.slice(0, 4)))];

  return (
    <div className="history-shell">
      <header className="history-in" style={{ '--i': 0 } as CSSProperties}>
        {bills.length > 0 && (
          <span className="history-eyebrow">
            {bills.length === 1 ? t('history.countOne') : t('history.count', { n: bills.length })}
          </span>
        )}
        <h1>{t('history.title')}</h1>
      </header>

      {!loading && !error && shown && (
        <section className="history-hero history-in" style={{ '--i': 1 } as CSSProperties}>
          <div className="history-hero-head" aria-live="polite">
            <span className="history-hero-month">{period(shown.period_month)}</span>
            <strong>{number(Math.round(shown.total_tl))} <small>TL</small></strong>
            {change === null ? (
              <span className="history-hero-note">{t('history.first')}</span>
            ) : (
              <span className="history-hero-note">
                <span className={'delta-pill' + (change > 0 ? ' up' : '')}>
                  {percent(Math.abs(change).toFixed(0))}
                  {change > 0 ? <ArrowUp size={12} strokeWidth={3} /> : <ArrowDown size={12} strokeWidth={3} />}
                </span>
                {t('history.vsPrevious')}
              </span>
            )}
          </div>

          <div className="history-chart" role="group" aria-label={t('history.chartAria')}>
            {slots.map(({ month, bill }, i) => (
              <button
                key={month}
                type="button"
                className="history-col"
                style={{ '--i': i } as CSSProperties}
                disabled={!bill}
                aria-pressed={bill ? bill.id === shown.id : undefined}
                aria-label={bill ? `${period(month)}: ${number(Math.round(bill.total_tl))} TL` : t('history.noBillMonth', { month: period(month) })}
                onClick={() => bill && setPicked(bill.period_month)}
              >
                <span className="history-col-track">
                  <span
                    className="history-col-bar"
                    style={bill ? { height: `${Math.max(8, (bill.total_tl / maxTotal) * 100)}%` } : undefined}
                  />
                </span>
                <span className="history-col-label">{shortMonth(month)}</span>
              </button>
            ))}
          </div>

          <Link to={`/history/${shown.id}`} className="history-hero-open">
            {t('history.open')}
            <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </section>
      )}

      {!loading && !error && summary && (
        <dl className="history-stats history-in" style={{ '--i': 2 } as CSSProperties}>
          {([
            ['history.average', summary.averageTl],
            ['history.highest', summary.highestTl],
            ['history.lowest', summary.lowestTl],
          ] as const).map(([key, value]) => (
            <div key={key}>
              <dt>{t(key)}</dt>
              <dd>{number(Math.round(value))} <small>TL</small></dd>
            </div>
          ))}
        </dl>
      )}

      {rising.length > 0 && (
        <div className="history-insight history-in" style={{ '--i': 2 } as CSSProperties}>
          <span className="stat-card-label"><TrendingUp size={17} strokeWidth={2} />{t('history.risingTitle')}</span>
          <ul>
            {rising.slice(0, RISING_SHOWN).map((r) => (
              <li key={r.deviceName} aria-label={t('history.rising', { name: r.deviceName, months: r.months })}>
                <span>{r.deviceName}</span>
                <span className="delta-pill up">{t('history.risingMonths', { months: r.months })}<ArrowUp size={12} strokeWidth={3} /></span>
              </li>
            ))}
          </ul>
          {rising.length > RISING_SHOWN && <span className="stat-card-note">{t('history.risingMore', { n: rising.length - RISING_SHOWN })}</span>}
        </div>
      )}

      {loading ? (
        <div className="history-list">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="history-row-skeleton" />
          ))}
        </div>
      ) : error ? (
        <div className="history-empty history-state-in">
          <div className="empty-icon-badge history-error-icon">
            <WifiOff size={26} strokeWidth={1.6} />
          </div>
          <p>{error}</p>
          <button type="button" className="history-retry-btn" onClick={load}>
            {t('history.retry')}
          </button>
        </div>
      ) : bills.length === 0 ? (
        <div className="history-empty history-state-in">
          <EmptyState
            icon={<FileClock size={26} strokeWidth={1.6} />}
            message={t('history.emptyMessage')}
            actionTo="/add"
            actionLabel={t('history.emptyAction')}
          />
        </div>
      ) : bills.length > 1 ? (
        <section className="history-all">
          <h2>{t('history.all')}</h2>
          {years.map((year) => (
            <div key={year}>
              {years.length > 1 && <h3>{year}</h3>}
              <ul className="history-list">
                {bills.filter((b) => b.period_month.startsWith(year)).map((bill) => {
                  const i = bills.indexOf(bill);
                  const prev = bills[i + 1];
                  const delta = prev ? ((bill.total_tl - prev.total_tl) / prev.total_tl) * 100 : null;
                  return (
                    <li key={bill.id} style={{ '--i': i } as CSSProperties}>
                      <Link to={`/history/${bill.id}`} className="history-row">
                        <span className="month">{period(bill.period_month)}</span>
                        {delta !== null && (
                          <span className={'history-row-delta' + (delta > 0 ? ' up' : '')}>
                            {delta > 0 ? <ArrowUp size={12} strokeWidth={3} /> : <ArrowDown size={12} strokeWidth={3} />}
                            {percent(Math.abs(delta).toFixed(0))}
                          </span>
                        )}
                        <span className="amount mono">{number(Math.round(bill.total_tl))} TL</span>
                        <ChevronRight className="history-row-chevron" size={17} strokeWidth={2.4} aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      {!loading && !error && bills.length >= 1 && bills.length < 3 && (
        <Link to="/add" className="history-nudge history-state-in">
          <span className="history-progress" aria-hidden="true">
            {[0, 1, 2].map((i) => <i key={i} className={i < bills.length ? 'on' : undefined} />)}
          </span>
          <span className="history-progress-count">{t('history.progress', { n: bills.length })}</span>
          <span className="history-nudge-text">{t('history.nudge')}</span>
          <span className="history-nudge-cta">{t('history.nudgeCta')}</span>
        </Link>
      )}
    </div>
  );
}
