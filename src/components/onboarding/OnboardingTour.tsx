import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, Check, Plus } from 'lucide-react';
import { useOnboarding } from '../../contexts/OnboardingContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApplianceVisual } from '../ApplianceVisual';
import { BrandMark } from '../BrandMark';
import './OnboardingTour.css';

// Copy lives in the dictionaries as onboarding.<id>.title / .desc.
const SLIDES = ['split', 'bill', 'devices', 'result'] as const;
type SlideId = (typeof SLIDES)[number];

// One sample household drives every scene, so the tour tells a single story:
// this bill, these appliances, this split.
const SAMPLE = [
  { key: 'fridge', tl: 236, pct: 28, color: 'var(--chart-1)' },
  { key: 'ac', tl: 211, pct: 25, color: 'var(--chart-2)' },
  { key: 'washer', tl: 126, pct: 15, color: 'var(--chart-3)' },
  { key: 'tv', tl: 101, pct: 12, color: 'var(--chart-4)' },
];
const SAMPLE_OTHER_PCT = 20;

/** The bill as one bar, which then splits into the appliances' shares. */
function SplitScene() {
  const { t, number } = useI18n();
  return (
    <div className="tour-scene tour-split" aria-hidden="true">
      <span className="tour-chip">{t('onboarding.sample.month')}</span>
      <p className="tour-big mono">{number(842)} <small>TL</small></p>
      <div className="tour-bar">
        {SAMPLE.map((d, i) => (
          <i key={d.key} style={{ flexGrow: d.pct, background: d.color, '--i': i } as CSSProperties} />
        ))}
        <i style={{ flexGrow: SAMPLE_OTHER_PCT, background: 'var(--chart-8)', '--i': SAMPLE.length } as CSSProperties} />
      </div>
      <div className="tour-split-icons">
        {SAMPLE.map((d, i) => (
          <span key={d.key} style={{ '--i': i } as CSSProperties}>
            <ApplianceVisual iconKey={d.key} size={20} imageSize={30} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** A bill being scanned and its numbers filling in. */
function BillScene() {
  const { t, number } = useI18n();
  return (
    <div className="tour-scene tour-bill" aria-hidden="true">
      <div className="tour-paper">
        <span className="tour-paper-line w60" />
        <span className="tour-paper-line w40" />
        <span className="tour-paper-line w80" />
        <span className="tour-paper-line w50" />
        <span className="tour-scan" />
      </div>
      <div className="tour-readout">
        <div style={{ '--i': 0 } as CSSProperties}>
          <span>{t('onboarding.sample.amount')}</span>
          <strong className="mono">{number(842)} TL</strong>
        </div>
        <div style={{ '--i': 1 } as CSSProperties}>
          <span>{t('onboarding.sample.usage')}</span>
          <strong className="mono">{number(325)} kWh</strong>
        </div>
      </div>
      <span className="tour-camera"><Camera size={20} strokeWidth={2} /></span>
    </div>
  );
}

/** Appliance tiles getting ticked, like the real picker. */
function DevicesScene() {
  const { deviceName } = useI18n();
  return (
    <div className="tour-scene tour-devices" aria-hidden="true">
      {SAMPLE.map((d, i) => (
        <div key={d.key} className="tour-tile" style={{ '--i': i } as CSSProperties}>
          <ApplianceVisual iconKey={d.key} size={26} imageSize={44} />
          <span>{deviceName(d.key, d.key)}</span>
          <b className="tour-tick"><Check size={12} strokeWidth={3.2} /></b>
        </div>
      ))}
    </div>
  );
}

/** The finished split: a donut and the TL each appliance costs. */
function ResultScene() {
  const { deviceName, number } = useI18n();
  let start = 0;
  const stops = SAMPLE.map((d) => {
    const s = `${d.color} ${start}% ${start + d.pct}%`;
    start += d.pct;
    return s;
  }).concat(`var(--chart-8) ${start}% 100%`);
  return (
    <div className="tour-scene tour-result" aria-hidden="true">
      <div className="tour-donut" style={{ background: `conic-gradient(${stops.join(', ')})` }}>
        <span className="mono">%{SAMPLE[0].pct}</span>
      </div>
      <ul className="tour-rows">
        {SAMPLE.slice(0, 3).map((d, i) => (
          <li key={d.key} style={{ '--i': i } as CSSProperties}>
            <i style={{ background: d.color }} />
            <span>{deviceName(d.key, d.key)}</span>
            <strong className="mono">{number(d.tl)} TL</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SCENES: Record<SlideId, () => JSX.Element> = {
  split: SplitScene,
  bill: BillScene,
  devices: DevicesScene,
  result: ResultScene,
};

const SWIPE_MIN_PX = 48;

export function OnboardingTour() {
  const { dismiss } = useOnboarding();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const rootRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const isFirst = index === 0;
  const isLast = index === SLIDES.length - 1;
  const slide = SLIDES[index];
  const Scene = SCENES[slide];

  useEffect(() => {
    primaryRef.current?.focus();
    // Keep the page underneath still while the tour covers it.
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function go(next: number) {
    if (next < 0 || next >= SLIDES.length || next === index) return;
    setDirection(next > index ? 'forward' : 'back');
    setIndex(next);
    // The back button disappears on the first slide; don't let focus fall out with it.
    if (next === 0) primaryRef.current?.focus();
  }

  function finishToAdd() {
    dismiss();
    navigate('/add');
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
      return;
    }
    if (event.key === 'ArrowRight') go(index + 1);
    if (event.key === 'ArrowLeft') go(index - 1);
    if (event.key !== 'Tab') return;

    const root = rootRef.current;
    if (!root) return;
    const focusable = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled])'));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = document.activeElement;
    if (event.shiftKey && (current === first || !root.contains(current))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (current === last || !root.contains(current))) {
      event.preventDefault();
      first.focus();
    }
  }

  function onPointerDown(e: ReactPointerEvent) {
    swipeStart.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: ReactPointerEvent) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? index + 1 : index - 1);
  }

  return (
    <div
      ref={rootRef}
      className="tour"
      role="dialog"
      aria-modal="true"
      aria-label={t('onboarding.aria')}
      onKeyDown={handleKeyDown}
    >
      <div className="tour-top">
        <span className="tour-brand">
          <span className="tour-mark"><BrandMark size={16} /></span>
          Watt Payı
        </span>
        <button type="button" className="tour-skip" onClick={dismiss}>
          {t('common.skip')}
        </button>
      </div>

      <div className="tour-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipeStart.current = null)}>
        <div key={slide} className={'tour-card ' + (direction === 'forward' ? 'tour-in-right' : 'tour-in-left')}>
          <Scene />
        </div>
        <div key={slide + '-text'} className={'tour-text ' + (direction === 'forward' ? 'tour-in-right' : 'tour-in-left')}>
          <p className="tour-step mono" aria-live="polite">
            {t('onboarding.stepOf', { n: index + 1, total: SLIDES.length })}
          </p>
          <h2>{t(`onboarding.${slide}.title`)}</h2>
          <p className="tour-desc">{t(`onboarding.${slide}.desc`)}</p>
        </div>
      </div>

      <div className="tour-progress" aria-hidden="true">
        {SLIDES.map((s, i) => (
          <span key={s} className={i === index ? 'active' : i < index ? 'done' : ''} />
        ))}
      </div>

      <div className="tour-actions">
        {!isFirst && (
          <button type="button" className="tour-back" aria-label={t('common.back')} onClick={() => go(index - 1)}>
            <ArrowLeft size={20} strokeWidth={2.2} />
          </button>
        )}
        {/* One button for every slide so focus stays put as the label changes. */}
        <button ref={primaryRef} type="button" className="tour-cta" onClick={isLast ? finishToAdd : () => go(index + 1)}>
          {isLast && <Plus size={19} strokeWidth={2.6} />}
          {isLast ? t('onboarding.addFirst') : t('onboarding.next')}
          {!isLast && <ArrowRight size={19} strokeWidth={2.4} />}
        </button>
      </div>
      {isLast && (
        <button type="button" className="tour-later" onClick={dismiss}>
          {t('onboarding.later')}
        </button>
      )}
    </div>
  );
}
