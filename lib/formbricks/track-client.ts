'use client';

import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import type { FormbricksActionCode } from '@/lib/formbricks/actions';

/**
 * Sender anonyme handlingshendelser til Formbricks uten bruker-ID eller annen PII.
 * No-op når SDK ikke er konfigurert.
 */
export function trackFormbricksAction(code: FormbricksActionCode): void {
  if (!isFormbricksEnabled() || typeof window === 'undefined') {
    return;
  }
  void import('@formbricks/js')
    .then((mod) => {
      void mod.default.track(code);
    })
    .catch(() => {
      // SDK-feil skal ikke påvirke kjerneflyt
    });
}