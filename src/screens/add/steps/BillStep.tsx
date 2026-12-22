import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes } from 'react';
import { CalendarDays, Camera, ChevronLeft, ChevronRight, Gauge, Receipt, TriangleAlert, Zap } from 'lucide-react';
import { monthKeyFromIso, monthKeyOf, shiftMonth, type MonthKey } from '../../../lib/periodMonth';
import { captureBillPhoto, extractBillFromPhoto } from '../../../lib/billExtraction';
import { parseAmount } from '../../../lib/parseAmount';
import { Sparkline } from '../../../components/Sparkline';
import { useI18n } from '../../../i18n/I18nContext';

export interface BillStepValue {
  billTl: number;
  ratePerKwh: number;
  /** Total consumption printed on the bill; makes the split use the all-in rate. */
  kwh?: number;
  periodDays?: number;
  /** The bill's month as `YYYY-MM-01`. */
  periodMonth: MonthKey;
}

export interface BillStepProps {
  /** Totals of earlier bills, newest first. */
  pastTotals: number[];
  /** Months that already have a saved bill. */
  takenMonths: ReadonlySet<MonthKey>;
  value: BillStepValue;
  onChange: (value: BillStepValue) => void;
}

// Loose plausibility bounds for a Turkish household bill, just wide enough to
// catch a fat-finger extra digit or a missed decimal without blocking real
// (if unusual) values. Never blocks saving — just a visible, dismissible nudge.
const BILL_TL_RANGE = { min: 50, max: 50000 };
const RATE_RANGE = { min: 0.5, max: 20 };

function looksOffRange(value: number, range: { min: number; max: number }) {
  return value > 0 && (value < range.min || value > range.max);
}

/**
 * A decimal text field that accepts "842,50", "842.50" and "1.842,50". type="number"
 * rejects the Turkish comma on iOS, so this keeps the typed text as a draft and
 * reports the parsed number; the draft only resyncs when the value changes from
 * outside (e.g. the bill photo fills it in).
 */
function DecimalInput({ value, onValue, comma, grouping, autoWidth, onReject, style, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number | undefined;
  onValue: (n: number) => void;
  /** Show the decimal separator as a comma (Turkish). */
  comma: boolean;
  /** Read the locale's thousands separator (amounts, not the unit price). */
  grouping?: boolean;
  /** Told when pasted text isn't a number (true), and when input is fine again. */
  onReject?: (rejected: boolean) => void;
  /** Size the field to its text, so a unit label can sit right after it. */
  autoWidth?: boolean;
}) {
  const show = (n: number | undefined) => (n ? (comma ? String(n).replace('.', ',') : String(n)) : '');
  const [draft, setDraft] = useState(show(value));
  const parse = (s: string) => parseAmount(s, grouping ? (comma ? '.' : ',') : undefined);
  useEffect(() => {
    if ((value || 0) !== (parse(draft) || 0)) setDraft(show(value));
  }, [value]);
  // Separators are about a third of a digit wide in this font.
  const seps = (draft.match(/[.,]/g) ?? []).length;
  const width = autoWidth ? `${Math.max(draft.length - seps * 0.6, 1)}ch` : undefined;
  return (
    <input
      {...rest}
      style={{ ...style, width }}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={draft}
      onChange={(e) => {
        const next = e.target.value.replace(/[^0-9.,]/g, '');
        const parsed = parse(next);
        if (parsed === null) {
          // A stray second separator is simply ignored; a failed paste is not.
          if ((e.nativeEvent as InputEvent).inputType === 'insertFromPaste') onReject?.(true);
          return;
        }
        onReject?.(false);
        setDraft(next);
        onValue(parsed);
      }}
    />
  );
}

function daysBetween(start: string | null, end: string | null): number | undefined {
  if (!start || !end) return undefined;
  const ms = Date.parse(end) - Date.parse(start);
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms / 86_400_000) : undefined;
}

/** How far back a bill can be entered. */
const MONTHS_BACK = 24;

export function BillStep({ value, onChange, pastTotals, takenMonths }: BillStepProps) {
  const { t, number, lang, period } = useI18n();
  const thisMonth = monthKeyOf(new Date());
  const oldestMonth = shiftMonth(thisMonth, -MONTHS_BACK);
  const monthTaken = takenMonths.has(value.periodMonth);
  const comma = lang === 'tr';
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [justFilled, setJustFilled] = useState(false);
  const [pasteRejected, setPasteRejected] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  async function handleCapture() {
    setReadError(null);
    setReading(true);
    try {
      const photo = await captureBillPhoto();
      if (!photo) {
        setReading(false);
        return;
      }
      const extracted = await extractBillFromPhoto(photo.base64, photo.mediaType);
      onChange({
        billTl: extracted.toplam_tutar ?? value.billTl,
        ratePerKwh: extracted.birim_fiyat ?? value.ratePerKwh,
        kwh: extracted.kwh ?? value.kwh,
        periodDays: daysBetween(extracted.donem_baslangic, extracted.donem_bitis) ?? value.periodDays,
        periodMonth: clampMonth(monthKeyFromIso(extracted.donem_bitis)) ?? value.periodMonth,
      });
      if (extracted.toplam_tutar === null) {
        setReadError(t('bill.readAmountError'));
      } else {
        // Briefly highlight the fields the OCR just filled in, so the win is felt, not just read.
        setJustFilled(true);
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setJustFilled(false), 700);
      }
    } catch {
      setReadError(t('bill.photoError'));
    } finally {
      setReading(false);
    }
  }

  const filled = justFilled ? ' flash' : '';

  function clampMonth(key: MonthKey | null): MonthKey | null {
    if (!key) return null;
    if (key > thisMonth) return thisMonth;
    return key < oldestMonth ? oldestMonth : key;
  }

  return (
    <div className="bento">
      <button
        type="button"
        className="add-row bill-photo bill-in"
        style={{ '--i': 0 } as CSSProperties}
        onClick={handleCapture}
        disabled={reading}
      >
        <Camera size={24} strokeWidth={1.8} />
        <span className="add-row-text">
          {reading ? t('bill.reading') : t('bill.takePhoto')}
          <small>{t('bill.photoSub')}</small>
        </span>
        <span className="add-row-go"><ChevronRight size={18} strokeWidth={2.2} /></span>
      </button>
      <p className="bill-photo-notice">{t('bill.photoNotice')}</p>
      {readError && <p className="form-error bill-full">{readError}</p>}

      <div className={'bill-month bill-in' + filled + (monthTaken ? ' taken' : '')} style={{ '--i': 1 } as CSSProperties}>
        <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />
        <span className="bill-month-text">
          <small id="billMonthLabel">{t('bill.month')}</small>
          <strong aria-live="polite">{period(value.periodMonth)}</strong>
        </span>
        <button
          type="button"
          className="bill-month-btn"
          aria-label={t('bill.monthPrev')}
          aria-describedby="billMonthLabel"
          disabled={value.periodMonth <= oldestMonth}
          onClick={() => onChange({ ...value, periodMonth: shiftMonth(value.periodMonth, -1) })}
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>
        <button
          type="button"
          className="bill-month-btn"
          aria-label={t('bill.monthNext')}
          aria-describedby="billMonthLabel"
          disabled={value.periodMonth >= thisMonth}
          onClick={() => onChange({ ...value, periodMonth: shiftMonth(value.periodMonth, 1) })}
        >
          <ChevronRight size={20} strokeWidth={2.2} />
        </button>
      </div>
      {monthTaken && (
        <p className="add-field-warning bill-full" role="alert">
          <TriangleAlert size={13} strokeWidth={2} />
          {t('bill.monthTaken')}
        </p>
      )}

      <div className={'stat-card stat-card--wide stat-card--glow stat-card--tap bill-in' + filled} style={{ '--i': 2 } as CSSProperties}>
        <label className="stat-card-label" htmlFor="billTl">
          <Zap size={17} className="stat-card-lime" fill="currentColor" strokeWidth={0} />{t('bill.amount')}
        </label>
        <div className="bill-value bill-value--big">
          <DecimalInput
            id="billTl"
            autoWidth
            grouping
            onReject={setPasteRejected}
            comma={comma}
            value={value.billTl}
            onValue={(billTl) => onChange({ ...value, billTl })}
            placeholder="0"
          />
          <span>TL</span>
        </div>
        {pasteRejected ? (
          <p className="add-field-warning" role="alert">
            <TriangleAlert size={13} strokeWidth={2} />
            {t('bill.pasteRejected')}
          </p>
        ) : looksOffRange(value.billTl, BILL_TL_RANGE) ? (
          <p className="add-field-warning">
            <TriangleAlert size={13} strokeWidth={2} />
            {t('bill.amountWarning')}
          </p>
        ) : pastTotals.length > 0 && (
          <span className="stat-card-note">{t('bill.lastBill', { tl: number(Math.round(pastTotals[0])) })}</span>
        )}
        <Sparkline points={pastTotals.slice(0, 6).reverse()} />
      </div>

      <div className={'stat-card stat-card--short stat-card--tap bill-in' + filled} style={{ '--i': 3 } as CSSProperties}>
        <label className="stat-card-label" htmlFor="rate"><Receipt size={17} strokeWidth={1.8} />{t('bill.rate')}</label>
        <div className="bill-value">
          <DecimalInput
            id="rate"
            comma={comma}
            value={value.ratePerKwh}
            onValue={(ratePerKwh) => onChange({ ...value, ratePerKwh })}
          />
        </div>
        <span className="stat-card-note">TL / kWh</span>
      </div>

      <div className={'stat-card stat-card--short stat-card--tap bill-in' + filled} style={{ '--i': 4 } as CSSProperties}>
        <label className="stat-card-label" htmlFor="kwh"><Gauge size={17} strokeWidth={1.8} />{t('bill.kwh')}</label>
        <div className="bill-value">
          <DecimalInput
            id="kwh"
            grouping
            comma={comma}
            value={value.kwh}
            onValue={(kwh) => onChange({ ...value, kwh: kwh || undefined })}
            placeholder="–"
          />
        </div>
        <span className="stat-card-note">kWh · {t('bill.kwhPlaceholder')}</span>
      </div>

      <div className={'stat-card stat-card--wide stat-card--tap bill-days bill-in' + filled} style={{ '--i': 5 } as CSSProperties}>
        <label className="stat-card-label" htmlFor="periodDays"><CalendarDays size={17} strokeWidth={1.8} />{t('bill.days')}</label>
        <div className="bill-value">
          <DecimalInput
            id="periodDays"
            comma={comma}
            value={value.periodDays}
            onValue={(days) => onChange({ ...value, periodDays: Math.round(days) || undefined })}
            placeholder="30"
          />
        </div>
        <span className="stat-card-note">{t('bill.daysHint')}</span>
      </div>

      {looksOffRange(value.ratePerKwh, RATE_RANGE) && (
        <p className="add-field-warning bill-full">
          <TriangleAlert size={13} strokeWidth={2} />
          {t('bill.rateWarning')}
        </p>
      )}
      <p className="result-note bill-full">{t('bill.kwhHint')}</p>
    </div>
  );
}
