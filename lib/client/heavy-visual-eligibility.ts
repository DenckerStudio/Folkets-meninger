const DESKTOP_MIN_WIDTH_PX = 768;

type NavigatorWithDeviceMemory = Navigator & { deviceMemory?: number };

/** Wide viewport (not mobile/narrow). Safe when `window` is undefined. */
export function isWideViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(`(min-width: ${DESKTOP_MIN_WIDTH_PX}px)`).matches;
}

/** Rough low-end heuristic: skip WebGL on constrained devices. */
export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return true;
  const cores = navigator.hardwareConcurrency;
  if (cores !== undefined && cores <= 4) return true;
  const memory = (navigator as NavigatorWithDeviceMemory).deviceMemory;
  if (memory !== undefined && memory <= 4) return true;
  return false;
}

/** Desktop-capable clients that should load the animated WebGL mesh after idle. */
export function shouldLoadLandingWebGlMesh(prefersReducedMotion: boolean): boolean {
  if (prefersReducedMotion) return false;
  if (!isWideViewport()) return false;
  if (isLowEndDevice()) return false;
  return true;
}

/** Clients that benefit from deferred GSAP scroll animations (skip mobile). */
export function shouldLoadLandingScrollAnimations(prefersReducedMotion: boolean): boolean {
  if (prefersReducedMotion) return false;
  if (!isWideViewport()) return false;
  return true;
}