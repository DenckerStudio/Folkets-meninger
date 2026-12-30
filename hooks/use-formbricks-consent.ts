'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  FORMBRICKS_CONSENT_CHANGED_EVENT,
  FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY,
  type FormbricksFeedbackConsent,
  type FormbricksFeedbackConsentState,
  readFormbricksFeedbackConsent,
  writeFormbricksFeedbackConsent,
} from '@/lib/formbricks/consent';
import { readFirstVoteSurveySampleIncluded } from '@/lib/formbricks/first-vote';
import {
  ensureFormbricksInitialized,
  teardownFormbricksClientAfterConsentRevoked,
} from '@/lib/formbricks/bootstrap';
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

  useEffect(() => {
    if (!isFormbricksEnabled()) return;
    if (consent === 'granted') {
      readFirstVoteSurveySampleIncluded();
      void ensureFormbricksInitialized();
      return;
    }
    if (consent === 'denied') {
      void teardownFormbricksClientAfterConsentRevoked();
    }
  }, [consent]);

  const applyConsent = useCallback((value: FormbricksFeedbackConsent) => {
    writeFormbricksFeedbackConsent(value);
    if (value === 'granted') {
      readFirstVoteSurveySampleIncluded();
      if (isFormbricksEnabled()) {
        void ensureFormbricksInitialized();
      }
      return;
    }
    void teardownFormbricksClientAfterConsentRevoked();
  }, []);

  return { consent, applyConsent, enabled: isFormbricksEnabled() };
}