'use client';

import { ensureFormbricksInitialized } from '@/lib/formbricks/bootstrap';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import type { FormbricksActionCode } from '@/lib/formbricks/actions';

/**
 * Sender anonyme handlingshendelser til Formbricks uten bruker-ID eller annen PII.
 * No-op når SDK ikke er konfigurert eller ikke ble initialisert.
 */
export function trackFormbricksAction(code: FormbricksActionCode): void {
  if (!isFormbricksEnabled() || typeof window === 'undefined') {
    return;
  }
  void ensureFormbricksInitialized()
    .then((ready) => {
      if (!ready) return;
      return import('@formbricks/js').then((mod) => mod.default.track(code));
    })
    .catch(() => {
      // SDK-feil skal ikke påvirke kjerneflyt
    });
}