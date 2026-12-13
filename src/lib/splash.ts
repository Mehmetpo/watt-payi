/**
 * The launch hand-off. index.html draws the same frame as the native launch
 * screen (the mark centred on the dark ground); once the app is ready the mark
 * flies into whichever element carries `data-splash-target` and the ground
 * fades away, so the icon people tapped becomes part of the first screen.
 *
 * The screen may mark elements to appear with the flight:
 * `data-splash-rise="0.4"` rises in at 40% of it, `data-splash-bloom` swells
 * in like a light being switched on.
 */

/** Hold the still mark at least this long after the page starts. */
const MIN_HOLD_MS = 450;
/** Never wait longer than this for the first screen's data. */
const MAX_WAIT_MS = 1400;
const FLIGHT_MS = 950;
/** Keyframes the flight is sampled into. */
const FRAMES = 60;

// Bolt artwork inside BrandMark's 100×100 box: 82 wide, centred on (51, 50).
const BOLT_WIDTH = 0.82;
const BOLT_CENTRE_X = 0.51;

/** Ease in and out with no velocity or acceleration at either end (smootherstep). */
const glide = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * One continuous move, sampled into keyframes. The vertical runs a little
 * ahead of the horizontal, which bends the path into a gentle arc, and the
 * size changes by equal ratios so the shrink looks even all the way.
 */
function flight(dx: number, dy: number, scale: number, fade: boolean): Keyframe[] {
  return Array.from({ length: FRAMES + 1 }, (_, i) => {
    const t = i / FRAMES;
    const x = dx * glide(t ** 1.12);
    const y = dy * glide(t ** 0.9);
    const frame: Keyframe = { offset: t, transform: `translate3d(${x}px, ${y}px, 0) scale(${scale ** glide(t)})` };
    if (fade) frame.opacity = 1 - glide(t);
    return frame;
  });
}

let started = false;

export function dismissSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash || started) return;
  started = true;
  const since = performance.now();

  const whenReady = () => {
    const now = performance.now();
    const busy = document.querySelector('[data-splash-busy="true"]');
    if (now < MIN_HOLD_MS || (busy && now - since < MAX_WAIT_MS)) {
      setTimeout(whenReady, 50);
      return;
    }
    leave(splash);
  };
  // One frame so the first screen has laid out before it is measured.
  requestAnimationFrame(whenReady);
}

function leave(splash: HTMLElement) {
  const mark = splash.querySelector<SVGElement>('.splash-mark');
  const ground = splash.querySelector<HTMLElement>('.splash-ground');
  const target = document.querySelector<HTMLElement>('[data-splash-target]');
  const done = () => {
    if (target) target.style.visibility = '';
    splash.remove();
  };
  // Finish events wait for a rendered frame; never leave the overlay behind.
  setTimeout(done, FLIGHT_MS * 5);
  splash.style.pointerEvents = 'none';

  if (!mark || !ground || typeof splash.animate !== 'function') return done();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    splash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = done;
    return;
  }

  // Settle the header's own entrance first, or the landing spot moves under us.
  target?.parentElement?.getAnimations().forEach((animation) => animation.finish());

  const from = mark.getBoundingClientRect();
  // The drawn mark, not its wrapper.
  const to = (target?.querySelector('svg') ?? target)?.getBoundingClientRect();
  const landing = to !== undefined && to.width > 0;
  let dx = 0;
  let dy = 0;
  let scale = 1.18;
  if (target && to && landing) {
    dx = to.left + to.width * BOLT_CENTRE_X - (from.left + from.width / 2);
    dy = to.top + to.height / 2 - (from.top + from.height / 2);
    scale = (to.width * BOLT_WIDTH) / from.width;
    // Hidden until the flying mark lands on it.
    target.style.visibility = 'hidden';
  }

  mark.style.willChange = 'transform';
  mark.animate(flight(dx, dy, scale, !landing), { duration: FLIGHT_MS, fill: 'forwards', easing: 'linear' }).onfinish = done;

  ground.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: FLIGHT_MS * 0.75,
    delay: FLIGHT_MS * 0.15,
    easing: 'cubic-bezier(.4, 0, .4, 1)',
    fill: 'forwards',
  });

  reveal(target);
}

/** The screen underneath comes to life as the ground clears. WAAPI, so the
    elements' own CSS entrance animations are not restarted afterwards. */
function reveal(target: HTMLElement | null) {
  const rise = (el: HTMLElement, delay: number) =>
    el.animate([{ opacity: 0, translate: '0 18px' }, { opacity: 1, translate: '0 0' }], {
      duration: 750,
      delay,
      easing: 'cubic-bezier(.22, .7, .2, 1)',
      fill: 'backwards',
    });

  document.querySelectorAll<HTMLElement>('[data-splash-bloom]').forEach((el) => {
    el.animate([{ opacity: 0, scale: '.7' }, { opacity: 1, scale: '1' }], {
      duration: FLIGHT_MS,
      delay: FLIGHT_MS * 0.3,
      easing: 'ease-out',
      fill: 'backwards',
    });
  });
  document.querySelectorAll<HTMLElement>('[data-splash-rise]').forEach((el) => {
    rise(el, FLIGHT_MS * Number(el.dataset.splashRise || 0.5));
  });
  // The block holding the landing spot stays put.
  [...document.querySelectorAll<HTMLElement>('.route-view > * > *, .bottom-nav')]
    .filter((el) => !el.contains(target))
    .forEach((el, i) => rise(el, FLIGHT_MS * 0.38 + Math.min(i, 5) * 60));
}
