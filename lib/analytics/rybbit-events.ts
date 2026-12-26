'use client';

import { isRybbitSiteIdConfigured } from '@/lib/analytics/rybbit-flags';

export type RybbitCustomEventName =
  | 'site_search'
  | 'politician_view'
  | 'sak_view'
  | 'poll_vote';

type RybbitEventPayload = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    rybbit?: {
      event?: (name: string, props?: Record<string, string | number | boolean>) => void;
    };
  }
}

/**
 * Sender lette, anonyme hendelser til Rybbit uten bruker-ID eller annen PII.
 */
export function trackRybbitEvent(name: RybbitCustomEventName, props?: RybbitEventPayload): void {
  if (typeof window === 'undefined' || !isRybbitSiteIdConfigured()) {
    return;
  }
  try {
    const cleaned: Record<string, string | number | boolean> = {};
    if (props) {
      for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined) continue;
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          cleaned[key] = value;
        }
      }
    }
    window.rybbit?.event?.(name, cleaned);
  } catch {
    // Analytics skal ikke påvirke kjerneflyt
  }
}