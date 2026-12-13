import { explainBillChange, roundBillChange, type ComparableBill } from '../lib/billChange';
import { useI18n } from '../i18n/I18nContext';
import './BillChangeReasons.css';

/** Why this bill differs from the one before: price, period length or usage. */
export function BillChangeReasons({ current, previous }: { current: ComparableBill; previous: ComparableBill }) {
  const { t, number } = useI18n();
  const exact = explainBillChange(current, previous);
  const change = exact && roundBillChange(exact, current.totalTl - previous.totalTl);
  const rows = change
    ? [
        { key: 'change.price', tl: change.priceTl },
        { key: 'change.usage', tl: change.usageTl },
        { key: 'change.days', tl: change.daysTl },
      ].filter((row) => row.tl !== 0)
    : [];
  if (change && rows.length === 0) return null;

  return (
    <section className="change-reasons">
      <h2>{t('change.title')}</h2>
      {change ? (
        <ul>
          {rows.map((row) => (
            <li key={row.key}>
              <span>{t(row.key)}</span>
              <strong className={row.tl > 0 ? 'up' : 'down'}>
                {row.tl > 0 ? '+' : '−'}
                {number(Math.abs(row.tl))} TL
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('change.needKwh')}</p>
      )}
    </section>
  );
}
