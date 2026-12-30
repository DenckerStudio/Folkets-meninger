import { useSyncExternalStore } from 'react';

const LG_BREAKPOINT_PX = 1024;

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(`(max-width: ${LG_BREAKPOINT_PX - 1}px)`);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

function getSnapshot() {
  return window.innerWidth < LG_BREAKPOINT_PX;
}

function getServerSnapshot() {
  return false;
}

/** `true` når viewport er under Tailwind `lg` (1024px). */
export function useIsBelowLg() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}