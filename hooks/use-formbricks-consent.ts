'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  FORMBRICKS_CONSENT_CHANGED_EVENT,
  FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY,
  type FormbricksFeedbackConsent,
  type FormbricksFeedbackConsentState,
  readFormbricksFeedbackConsent,
  writeFormbricksFeedbackConsent,
} from '@/lib/formbricks/consent';
import { readFirstVoteSurveySampleIncluded } from '@/lib/formbricks/first-vote';
import { ensureFormbricksInitialized } from '@/lib/formbricks/bootstrap';
import {
  reloadForFormbricksReconsent,
  runFormbricksConsentRevocationReload,
} from '@/lib/formbricks/consent-lifecycle';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

function subscribeConsent(onStoreChange: () => void) {
  const handler = () => onStoreChange();
  window.addEventListener(FORMBRICKS_CONSENT_CHANGED_EVENT, handler);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FORMBRICKS_CONSENT_CHANGED_EVENT, handler);
    window.removeEventListener('storage', onStorage);
  };
}

function readConsentSnapshot(): FormbricksFeedbackConsentState {
  return readFormbricksFeedbackConsent();
}

export function useFormbricksConsent() {
  const consent = useSyncExternalStore(subscribeConsent, readConsentSnapshot, () => null);

  const applyConsent = useCallback((value: FormbricksFeedbackConsent) => {
    const previous = readFormbricksFeedbackConsent();
    writeFormbricksFeedbackConsent(value);

    if (value === 'denied') {
      runFormbricksConsentRevocationReload();
      return;
    }

    readFirstVoteSurveySampleIncluded();
    if (!isFormbricksEnabled()) return;

    if (previous === 'denied') {
      reloadForFormbricksReconsent();
      return;
    }

    void ensureFormbricksInitialized();
  }, []);

  return { consent, applyConsent, enabled: isFormbricksEnabled() };
}