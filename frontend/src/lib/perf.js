// Central performance/capability guard. Used to drop expensive cinematic
// effects (particles, WebGL/canvas, continuous blur/glow animations) on devices
// that can't afford them, while keeping the premium look on capable desktops.

let cached;
export function shouldReduceEffects() {
  if (typeof window === 'undefined') return true;
  if (cached !== undefined) return cached;
  let reduced = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { /* ignore */ }
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  let mobile = false;
  try {
    mobile = window.matchMedia('(max-width: 768px)').matches;
  } catch { /* ignore */ }
  cached = reduced || cores <= 4 || memory <= 4 || mobile;
  return cached;
}

// Run non-critical work when the main thread is idle (charts, cinematic
// effects, analytics) so it never competes with first paint / hydration.
export function onIdle(callback, timeout = 2000) {
  if (typeof window === 'undefined') return undefined;
  if ('requestIdleCallback' in window) return window.requestIdleCallback(callback, { timeout });
  return window.setTimeout(callback, Math.min(timeout, 1200));
}
