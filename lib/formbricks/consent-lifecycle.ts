'use client';

import {
  clearFormbricksVendorClientState,
} from '@/lib/formbricks/browser-cleanup';
import { bumpFormbricksInitGeneration, resetFormbricksClientState } from '@/lib/formbricks/bootstrap';

let consentRevocationInFlight = false;

/**
 * Enkelt tilbakekallingsløp: rydd vendor-tilstand én gang, deretter hard reload.
 * Kalles kun ved «Av» / «Nei takk» (etter at samtykke er skrevet til denied).
 */
export function runFormbricksConsentRevocationReload(): void {
  if (typeof window === 'undefined' || consentRevocationInFlight) return;
  consentRevocationInFlight = true;

  bumpFormbricksInitGeneration();
  resetFormbricksClientState();
  clearFormbricksVendorClientState();

  void import('@formbricks/js')
    .then((mod) => mod.default.logout())
    .catch(() => {
      // ignore
    });

  if (window.formbricks) {
    void window.formbricks.logout().catch(() => {
      // ignore
    });
    window.formbricks = undefined;
  }

  window.location.reload();
}

/** Etter tidligere avslag: full sideinnlasting gir ren SDK-init ved nytt «På». */
export function reloadForFormbricksReconsent(): void {
  if (typeof window === 'undefined') return;
  window.location.reload();
}