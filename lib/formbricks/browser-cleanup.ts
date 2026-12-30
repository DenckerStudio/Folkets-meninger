'use client';

import {
  FORMBRICKS_BROWSER_STORAGE_PREFIXES,
  readFormbricksFeedbackConsent,
} from '@/lib/formbricks/consent';

const FORMBRICKS_COOKIE_NAME_FRAGMENTS = ['formbricks', 'fb-'] as const;
const FORMBRICKS_SESSION_PREFIXES = ['formbricks', 'fb-'] as const;

function canUseDomStorage(): boolean {
  return typeof window !== 'undefined';
}

function keyMatchesFormbricksVendor(key: string): boolean {
  const lower = key.toLowerCase();
  return FORMBRICKS_BROWSER_STORAGE_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/** Removes Formbricks keys from localStorage (not fm-formbricks consent keys). */
export function clearFormbricksVendorLocalStorage(): void {
  if (!canUseDomStorage()) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (keyMatchesFormbricksVendor(key)) toRemove.push(key);
    }
    for (const key of toRemove) window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function clearFormbricksVendorSessionStorage(): void {
  if (!canUseDomStorage()) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (!key) continue;
      const lower = key.toLowerCase();
      if (FORMBRICKS_SESSION_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function clearFormbricksCookies(): void {
  if (typeof document === 'undefined') return;
  try {
    const host = window.location.hostname;
    const parts = host.split('.');
    const domainCandidates = [undefined, host, `.${host}`];
    if (parts.length > 2) {
      domainCandidates.push(`.${parts.slice(-2).join('.')}`);
    }

    const cookies = document.cookie.split(';');
    for (const chunk of cookies) {
      const name = chunk.split('=')[0]?.trim();
      if (!name) continue;
      const lower = name.toLowerCase();
      if (!FORMBRICKS_COOKIE_NAME_FRAGMENTS.some((frag) => lower.includes(frag))) continue;
      for (const domain of domainCandidates) {
        const domainAttr = domain ? `; domain=${domain}` : '';
        document.cookie = `${name}=; Max-Age=0; path=/${domainAttr}`;
      }
    }
  } catch {
    // ignore
  }
}

/** Closes any open Formbricks survey UI in the DOM. */
export function removeFormbricksSurveyDom(): void {
  if (typeof document === 'undefined') return;
  const selectors = ['#formbricks-modal', '[id^="formbricks"]', '.fb-survey-root', '.formbricks-survey'];
  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach((node) => {
      node.remove();
    });
  }
}

/** Full vendor cleanup (local + session + cookies + DOM). Does not touch fm-formbricks consent. */
export function clearFormbricksVendorClientState(): void {
  removeFormbricksSurveyDom();
  clearFormbricksVendorLocalStorage();
  clearFormbricksVendorSessionStorage();
  clearFormbricksCookies();
}

/** Etter tilbakekalling eller ved sideinnlasting uten samtykke — ingen SDK-skrift tilbake. */
export function clearFormbricksVendorStateWhenConsentDenied(): void {
  if (readFormbricksFeedbackConsent() !== 'denied') return;
  clearFormbricksVendorClientState();
  if (typeof window !== 'undefined' && window.formbricks) {
    window.formbricks = undefined;
  }
}