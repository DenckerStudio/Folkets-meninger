'use client';
import { useCallback, useSyncExternalStore } from 'react';

export function useContextModuleValidity(expiresAtMs?: number) {
  const subscribe = useCallback((change: () => void) => {
    if (expiresAtMs == null) return () => {};
    const timer = window.setTimeout(change, Math.max(0, expiresAtMs - Date.now()));
    document.addEventListener('visibilitychange', change);
    window.addEventListener('focus', change);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', change); window.removeEventListener('focus', change); };
  }, [expiresAtMs]);
  const snapshot = useCallback(() => expiresAtMs == null || Date.now() < expiresAtMs, [expiresAtMs]);
  return useSyncExternalStore(subscribe, snapshot, () => true);
}
