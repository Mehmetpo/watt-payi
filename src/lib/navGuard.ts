// A tiny app-wide hook point so a screen with unsaved input (the Add wizard) can
// intercept taps on the bottom nav, which lives outside its component tree.
// The guard returns true when it has taken over the navigation (e.g. to ask first).
type NavGuard = (to: string) => boolean;

let current: NavGuard | null = null;

export function setNavGuard(guard: NavGuard | null) {
  current = guard;
}

/** True if a guard blocked navigating to `to`; the caller should then not navigate. */
export function navGuardBlocks(to: string): boolean {
  return current ? current(to) : false;
}
