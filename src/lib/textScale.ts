// iOS WKWebView ignores the system text size (Dynamic Type) unless the page
// opts in with the `-apple-system-body` font keyword. Using it directly would
// change the root size to 17px at the default setting, so instead we measure
// what that keyword resolves to and scale our 16px root by the same ratio:
// the default setting keeps today's layout, larger settings grow every rem.
// Android WebView already applies the system font scale on its own.
const IOS_DEFAULT_BODY_PX = 17;
const BASE_ROOT_PX = 16;

function measureSystemBodyPx(): number | null {
  if (typeof CSS === 'undefined' || !CSS.supports('font', '-apple-system-body')) return null;
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;font:-apple-system-body';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return Number.isFinite(px) && px > 0 ? px : null;
}

function applyTextScale() {
  const bodyPx = measureSystemBodyPx();
  if (bodyPx === null) return;
  const ratio = Math.min(Math.max(bodyPx / IOS_DEFAULT_BODY_PX, 0.85), 2.5);
  document.documentElement.style.fontSize = `${(BASE_ROOT_PX * ratio).toFixed(2)}px`;
}

/** Follow the system text size now and whenever the app returns to the foreground. */
export function initTextScale() {
  applyTextScale();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') applyTextScale();
  });
}
