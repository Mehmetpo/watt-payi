import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronRight, FileClock, TrendingUp, WifiOff, Zap } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { detectRisingDevices, type BillWithItems } from '../../lib/trends';
import { summarizeBills } from '../../lib/billStats';
import { useI18n } from '../../i18n/I18nContext';
import { Skeleton } from '../../components/ui/skeleton';
import { Sparkline } from '../../components/Sparkline';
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

/** How many recent bills the trend line covers. */
const TREND_WINDOW = 12;

export function HistoryScreen() {
  const { t, number, percent, period, deviceName } = useI18n();
  const [bills, setBills] = useState<BillRow[]>([]);
  const [rising, setRising] = useState<{ deviceName: string; months: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="history-shell">
      <header className="history-in" style={{ '--i': 0 } as CSSProperties}>
        {bills.length > 0 && <span className="history-eyebrow">{t('history.count', { n: bills.length })}</span>}
        <h1>{t('history.title')}</h1>
      </header>

      {!loading && !error && summary && (
        <div className="bento history-in" style={{ '--i': 1 } as CSSProperties}>
          <div className="stat-card stat-card--glow stat-card--wide">
            <span className="stat-card-label">
              <Zap size={17} className="stat-card-lime" fill="currentColor" strokeWidth={0} />
              {t('history.average')}
            </span>
            <strong>{number(summary.averageTl)} <small>TL</small></strong>
            <Sparkline points={bills.slice(0, TREND_WINDOW).map((b) => b.total_tl).reverse()} />
          </div>
          <div className="stat-card stat-card--short">
            <span className="stat-card-label"><ArrowUp size={17} strokeWidth={2.2} />{t('history.highest')}</span>
            <strong>{number(summary.highestTl)} <small>TL</small></strong>
          </div>
          <div className="stat-card stat-card--short">
            <span className="stat-card-label"><ArrowDown size={17} strokeWidth={2.2} />{t('history.lowest')}</span>
            <strong>{number(summary.lowestTl)} <small>TL</small></strong>
          </div>
        </div>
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
      ) : (
        <div className="history-list">
          {(() => {
            const maxTotal = Math.max(...bills.map((b) => b.total_tl));
            const showBars = bills.length >= 2;
            return bills.map((bill, i) => {
              const prev = bills[i + 1];
              const delta = prev ? ((bill.total_tl - prev.total_tl) / prev.total_tl) * 100 : null;
              return (
                <Link
                  key={bill.id}
                  to={`/history/${bill.id}`}
                  className="history-row"
                  style={{ '--i': i } as CSSProperties}
                >
                  <div className="history-row-main">
                    <div className="history-row-top">
                      <span className="month">{period(bill.period_month)}</span>
                      {delta !== null && (
                        <span className={'delta-pill' + (delta > 0 ? ' up' : '')}>
                          {percent(Math.abs(delta).toFixed(0))}
                          {delta > 0 ? <ArrowUp size={12} strokeWidth={3} /> : <ArrowDown size={12} strokeWidth={3} />}
                        </span>
                      )}
                      <span className="amount mono">{number(Math.round(bill.total_tl))} TL</span>
                    </div>
                    {showBars && (
                      <div className="history-row-track">
                        <div
                          className={'history-row-bar' + (i === 0 ? ' latest' : '')}
                          style={{ transform: `scaleX(${Math.max(0.04, bill.total_tl / maxTotal)})` }}
                        />
                      </div>
                    )}
                  </div>
                  <span className={'history-row-go' + (i === 0 ? ' latest' : '')} aria-hidden="true">
                    <ChevronRight size={17} strokeWidth={2.4} />
                  </span>
                </Link>
              );
            });
          })()}
        </div>
      )}

      {!loading && !error && bills.length >= 1 && bills.length < 3 && (
        <Link to="/add" className="history-nudge history-state-in">
          <span>{t('history.nudge')}</span>
          <span className="history-nudge-cta">{t('history.nudgeCta')}</span>
        </Link>
      )}
    </div>
  );
}
