'use client';

import type formbricksType from '@formbricks/js';
import {
  clearFormbricksCookies,
  clearFormbricksVendorLocalStorage,
  removeFormbricksSurveyDom,
} from '@/lib/formbricks/browser-cleanup';
import { hasFormbricksFeedbackConsent } from '@/lib/formbricks/consent';
import {
  getFormbricksPublicAppUrl,
  getFormbricksPublicEnvironmentId,
  getFormbricksPublicWorkspaceId,
} from '@/lib/formbricks/public-config';
import { pathnameBlocksFormbricksEntirely } from '@/lib/formbricks/suppression';

let readyPromise: Promise<boolean> | null = null;
let isReady = false;
let initGeneration = 0;

function legacyCoreScriptUrl(appUrl: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/js/formbricks.umd.cjs`;
}

function consentAllowsFormbricksInit(): boolean {
  if (typeof window === 'undefined') return false;
  if (pathnameBlocksFormbricksEntirely(window.location.pathname)) return false;
  return hasFormbricksFeedbackConsent();
}

function loadLegacyCoreScript(appUrl: string, generation: number): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!consentAllowsFormbricksInit() || generation !== initGeneration) return Promise.resolve();
  if (window.formbricks) return Promise.resolve();

  const src = legacyCoreScriptUrl(appUrl);
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) {
    return new Promise((resolve) => {
      if (!consentAllowsFormbricksInit() || generation !== initGeneration) {
        resolve();
        return;
      }
      if (window.formbricks) {
        resolve();
        return;
      }
      const timer = window.setInterval(() => {
        if (!consentAllowsFormbricksInit() || generation !== initGeneration) {
          window.clearInterval(timer);
          resolve();
          return;
        }
        if (window.formbricks) {
          window.clearInterval(timer);
          resolve();
        }
      }, 50);
      window.setTimeout(() => {
        window.clearInterval(timer);
        resolve();
      }, 10_000);
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Formbricks core script failed to load'));
    document.head.appendChild(script);
  });
}

export function isFormbricksClientReady(): boolean {
  return isReady && consentAllowsFormbricksInit();
}

function formbricksMayInitializeOnPage(): boolean {
  return consentAllowsFormbricksInit();
}

/** Last js-core fra selvhost (legacy-URL) før @formbricks/js setup — unngår 404 på web.umd.cjs. */
export function ensureFormbricksInitialized(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (!formbricksMayInitializeOnPage()) return Promise.resolve(false);
  if (isReady && window.formbricks) return Promise.resolve(true);
  if (readyPromise) return readyPromise;

  const workspaceId = getFormbricksPublicWorkspaceId();
  const environmentId = getFormbricksPublicEnvironmentId();
  const appUrl = getFormbricksPublicAppUrl();
  if (!workspaceId && !environmentId) {
    return Promise.resolve(false);
  }

  const generation = initGeneration;

  readyPromise = (async () => {
    try {
      await loadLegacyCoreScript(appUrl, generation);
      if (!consentAllowsFormbricksInit() || generation !== initGeneration) {
        isReady = false;
        readyPromise = null;
        return false;
      }
      const mod = await import('@formbricks/js');
      const formbricks = mod.default as typeof formbricksType;
      if (!consentAllowsFormbricksInit() || generation !== initGeneration) {
        isReady = false;
        readyPromise = null;
        return false;
      }
      const setupConfig = workspaceId
        ? { appUrl, workspaceId, prefetch: false as const }
        : { appUrl, environmentId: environmentId!, prefetch: false as const };
      await formbricks.setup(setupConfig);
      try {
        await formbricks.setLanguage('no');
      } catch {
        // older instances may ignore
      }
      isReady = Boolean(window.formbricks) && consentAllowsFormbricksInit();
      if (!isReady) readyPromise = null;
      return isReady;
    } catch {
      isReady = false;
      readyPromise = null;
      return false;
    }
  })();

  return readyPromise;
}

export function resetFormbricksClientForConsentRevoked(): void {
  void teardownFormbricksClientAfterConsentRevoked();
}

/** Full teardown: close UI, logout SDK, clear vendor storage/cookies. */
export async function teardownFormbricksClientAfterConsentRevoked(): Promise<void> {
  initGeneration += 1;
  isReady = false;
  readyPromise = null;

  removeFormbricksSurveyDom();

  if (typeof window !== 'undefined' && window.formbricks) {
    try {
      await window.formbricks.logout();
    } catch {
      // ignore
    }
    try {
      const mod = await import('@formbricks/js');
      await mod.default.logout();
    } catch {
      // ignore
    }
  }

  clearFormbricksVendorLocalStorage();
  clearFormbricksCookies();

  if (typeof window !== 'undefined') {
    window.formbricks = undefined;
  }
}