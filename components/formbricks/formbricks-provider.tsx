'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { FormbricksConsentBanner } from '@/components/formbricks/formbricks-consent-banner';
import { FormbricksSuppressionHost } from '@/components/formbricks/formbricks-suppression-host';
import {
  FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY,
  hasFormbricksFeedbackConsent,
} from '@/lib/formbricks/consent';
import { ensureFormbricksInitialized } from '@/lib/formbricks/bootstrap';
import { clearFormbricksVendorStateWhenConsentDenied } from '@/lib/formbricks/browser-cleanup';
import { runFormbricksConsentRevocationReload } from '@/lib/formbricks/consent-lifecycle';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import { pathnameBlocksFormbricksEntirely } from '@/lib/formbricks/suppression';

function FormbricksSetup() {
  const pathname = usePathname();

  useEffect(() => {
    clearFormbricksVendorStateWhenConsentDenied();
    if (!isFormbricksEnabled() || pathnameBlocksFormbricksEntirely(pathname)) return;
    if (!hasFormbricksFeedbackConsent()) return;
    void ensureFormbricksInitialized();
  }, [pathname]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY) return;
      if (!isFormbricksEnabled() || pathnameBlocksFormbricksEntirely(pathname)) return;
      if (event.newValue === 'denied') {
        runFormbricksConsentRevocationReload();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [pathname]);

  return null;
}

function FormbricksRouteSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (!isFormbricksEnabled() || pathnameBlocksFormbricksEntirely(pathname)) return;
    if (!hasFormbricksFeedbackConsent()) return;
    void ensureFormbricksInitialized().then((ok) => {
      if (!ok || !hasFormbricksFeedbackConsent()) return;
      void import('@formbricks/js').then((mod) => {
        void mod.default.registerRouteChange();
      });
    });
  }, [pathname, search]);

  return null;
}

export function FormbricksProvider() {
  if (!isFormbricksEnabled()) {
    return null;
  }

  return (
    <>
      <Suspense fallback={null}>
        <FormbricksSuppressionHost />
      </Suspense>
      <FormbricksConsentBanner />
      <FormbricksSetup />
      <Suspense fallback={null}>
        <FormbricksRouteSync />
      </Suspense>
    </>
  );
}