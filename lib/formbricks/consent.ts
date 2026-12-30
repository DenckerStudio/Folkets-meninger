'use client';

export const FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY = 'fm-formbricks-feedback-consent';

export type FormbricksFeedbackConsent = 'granted' | 'denied';

export type FormbricksFeedbackConsentState = FormbricksFeedbackConsent | null;

export const FORMBRICKS_CONSENT_CHANGED_EVENT = 'fm:formbricks-consent-changed';

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function readFormbricksFeedbackConsent(): FormbricksFeedbackConsentState {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY);
    if (raw === 'granted' || raw === 'denied') return raw;
    return null;
  } catch {
    return null;
  }
}

export function writeFormbricksFeedbackConsent(value: FormbricksFeedbackConsent): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY, value);
    window.dispatchEvent(new CustomEvent(FORMBRICKS_CONSENT_CHANGED_EVENT, { detail: value }));
  } catch {
    // private mode / quota
  }
}

export function clearFormbricksFeedbackConsent(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(FORMBRICKS_FEEDBACK_CONSENT_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(FORMBRICKS_CONSENT_CHANGED_EVENT, { detail: null }));
  } catch {
    // ignore
  }
}

export function hasFormbricksFeedbackConsent(): boolean {
  return readFormbricksFeedbackConsent() === 'granted';
}

/** Prefixes Formbricks may write before consent — used in e2e/guards only. */
export const FORMBRICKS_BROWSER_STORAGE_PREFIXES = ['formbricks', 'fb-'] as const;

export function listFormbricksBrowserStorageKeys(): string[] {
  if (!canUseStorage()) return [];
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (FORMBRICKS_BROWSER_STORAGE_PREFIXES.some((prefix) => key.toLowerCase().startsWith(prefix))) {
        keys.push(key);
      }
    }
    return keys;
  } catch {
    return [];
  }
}