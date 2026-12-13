import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileX2, Gauge, Share2, Trash2, TriangleAlert, WifiOff, Zap } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { BillBreakdown } from '../../components/BillBreakdown';
import { BillBreakdownSkeleton } from '../../components/BillBreakdownSkeleton';
import { BillChangeReasons } from '../../components/BillChangeReasons';
import type { ComparableBill } from '../../lib/billChange';
import { DEVICE_CATALOG } from '../../data/deviceCatalog';
import { useI18n } from '../../i18n/I18nContext';
import { shareBillBreakdown } from '../../lib/shareBill';
import { Card, CardContent } from '../../components/ui/card';
import { HoldToConfirmButton } from '../../components/HoldToConfirmButton';
import type { BillItem } from '../../types/domain';
import '../../styles/bento.css';
import './HistoryScreen.css';

export function HistoryDetailScreen() {
  const { t, lang, number, period } = useI18n();
  const { billId } = useParams<{ billId: string }>();
  const [periodMonth, setPeriodMonth] = useState<string | null>(null);
  const [totalTl, setTotalTl] = useState(0);
  const [rate, setRate] = useState<number | null>(null);
  const [compare, setCompare] = useState<[ComparableBill, ComparableBill] | null>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const navigate = useNavigate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function deleteBill() {
    if (!billId) return;
    setDeleting(true);
    setDeleteError(null);
    // bill_items rows go with it (on delete cascade).
    const { error: delError } = await supabase.from('bills').delete().eq('id', billId);
    if (delError) {
      setDeleting(false);
      setDeleteError(t('historyDetail.deleteError'));
      return;
    }
    navigate('/history', { replace: true });
  }

  const load = useCallback(async () => {
    if (!billId) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const { data: bill, error: billError } = await supabase
        .from('bills')
        .select('total_tl, period_month, rate_tl_per_kwh, kwh, period_days')
        .eq('id', billId)
        .single();

      if (billError) {
        // PGRST116 = no row matched .single(): the bill doesn't exist (or isn't
        // this user's), which is a "not found" state, not a fetch failure.
        if (billError.code === 'PGRST116') {
          setNotFound(true);
          return;
        }
        throw billError;
      }
      setTotalTl(bill.total_tl);
      setPeriodMonth(bill.period_month);
      setRate(bill.rate_tl_per_kwh || null);

      const { data: before } = await supabase
        .from('bills')
        .select('total_tl, kwh, period_days')
        .lt('period_month', bill.period_month)
        .order('period_month', { ascending: false })
        .limit(1);
      const comparable = (b: { total_tl: number; kwh: number | null; period_days: number | null }) => ({
        totalTl: b.total_tl,
        kwh: b.kwh,
        periodDays: b.period_days,
      });
      setCompare(before?.[0] ? [comparable(bill), comparable(before[0])] : null);

      const { data: billItems, error: itemsError } = await supabase
        .from('bill_items')
        .select('id, device_key, device_name, watt, hours_per_week, monthly_kwh_raw, calibrated_tl, pct_share')
        .eq('bill_id', billId);

      if (itemsError) throw itemsError;

      setItems(
        (billItems ?? []).map((row) => ({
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
    } catch (err) {
      console.error('HistoryDetailScreen: fatura detayı yüklenemedi', err);
      setError(t('historyDetail.loadError'));
    } finally {
      setLoading(false);
    }
  }, [billId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const iconByKey = (key: string | null) => (key ? DEVICE_CATALOG.find((d) => d.key === key)?.iconKey ?? 'other' : 'other');

  return (
    <div className="history-shell">
      <div className="history-detail-topbar">
        <Link to="/history" className="history-round-btn" aria-label={t('historyDetail.backToHistory')}>
          <ArrowLeft size={20} strokeWidth={2} />
        </Link>
        {!loading && !error && !notFound && (
          <button
            type="button"
            className="history-round-btn"
            aria-label={t('share.aria')}
            onClick={() =>
              shareBillBreakdown(
                periodMonth ? period(periodMonth) : t('historyDetail.thisMonth'),
                totalTl,
                items,
                lang,
              )
            }
          >
            <Share2 size={18} strokeWidth={1.8} />
          </button>
        )}
      </div>
      {!loading && !error && !notFound && (
        <>
          <header className="history-in">
            <span className="history-eyebrow">{t('historyDetail.eyebrow')}</span>
            <h1>{periodMonth && period(periodMonth)}</h1>
          </header>
          <div className="bento history-in">
            <div className="stat-card stat-card--glow stat-card--short">
              <span className="stat-card-label">
                <Zap size={17} className="stat-card-lime" fill="currentColor" strokeWidth={0} />{t('home.spend')}
              </span>
              <strong>{number(Math.round(totalTl))} <small>TL</small></strong>
            </div>
            <div className="stat-card stat-card--short">
              <span className="stat-card-label"><Gauge size={17} strokeWidth={1.8} />{t('home.usage')}</span>
              <strong>{rate ? <>{number(Math.round(totalTl / rate))} <small>kWh</small></> : '–'}</strong>
            </div>
          </div>
        </>
      )}
      {!loading && !error && !notFound && compare && <BillChangeReasons current={compare[0]} previous={compare[1]} />}
      <Card>
        <CardContent>
          {loading ? (
            <BillBreakdownSkeleton />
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
          ) : notFound ? (
            <div className="history-empty history-state-in">
              <div className="empty-icon-badge">
                <FileX2 size={26} strokeWidth={1.6} />
              </div>
              <p>{t('historyDetail.notFound')}</p>
              <Link to="/history">{t('historyDetail.backToHistory')}</Link>
            </div>
          ) : (
            <BillBreakdown totalTl={totalTl} items={items} iconKeyFor={iconByKey} showTotal={false} />
          )}
        </CardContent>
      </Card>

      {!loading && !error && !notFound && (
        <div className="history-danger">
          {!confirmingDelete ? (
            <button type="button" className="history-delete-link" onClick={() => setConfirmingDelete(true)}>
              <Trash2 size={16} strokeWidth={1.9} aria-hidden="true" />
              {t('historyDetail.delete')}
            </button>
          ) : (
            <div className="history-delete-confirm" role="group" aria-label={t('historyDetail.delete')}>
              <TriangleAlert size={18} strokeWidth={1.8} aria-hidden="true" />
              <p>{t('historyDetail.deleteWarning', { month: periodMonth ? period(periodMonth) : '' })}</p>
              <div className="history-delete-actions">
                <button type="button" className="history-delete-cancel" onClick={() => setConfirmingDelete(false)} disabled={deleting}>
                  {t('historyDetail.deleteCancel')}
                </button>
                <HoldToConfirmButton
                  className="history-hold-delete"
                  onConfirm={deleteBill}
                  disabled={deleting}
                  idleLabel={deleting ? t('historyDetail.deleting') : t('historyDetail.holdToDelete')}
                  holdingLabel={t('historyDetail.holdingDelete')}
                />
              </div>
            </div>
          )}
          {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
        </div>
      )}
    </div>
  );
}
