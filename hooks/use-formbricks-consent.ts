'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  FORMBRICKS_CONSENT_CHANGED_EVENT,
  type FormbricksFeedbackConsent,
  type FormbricksFeedbackConsentState,
  readFormbricksFeedbackConsent,
  writeFormbricksFeedbackConsent,
} from '@/lib/formbricks/consent';
import { readFirstVoteSurveySampleIncluded } from '@/lib/formbricks/first-vote';
import { ensureFormbricksInitialized, resetFormbricksClientForConsentRevoked } from '@/lib/formbricks/bootstrap';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

function subscribeConsent(onStoreChange: () => void) {
  const handler = () => onStoreChange();
  window.addEventListener(FORMBRICKS_CONSENT_CHANGED_EVENT, handler);
  return () => window.removeEventListener(FORMBRICKS_CONSENT_CHANGED_EVENT, handler);
}

function readConsentSnapshot(): FormbricksFeedbackConsentState {
  return readFormbricksFeedbackConsent();
}

export function useFormbricksConsent() {
  const consent = useSyncExternalStore(subscribeConsent, readConsentSnapshot, () => null);

  const applyConsent = useCallback((value: FormbricksFeedbackConsent) => {
    writeFormbricksFeedbackConsent(value);
    if (value === 'granted') {
      readFirstVoteSurveySampleIncluded();
      if (isFormbricksEnabled()) {
        void ensureFormbricksInitialized();
      }
      return;
    }
    resetFormbricksClientForConsentRevoked();
  }, []);

  return { consent, applyConsent, enabled: isFormbricksEnabled() };
}