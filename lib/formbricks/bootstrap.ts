'use client';

import type formbricksType from '@formbricks/js';
import { hasFormbricksFeedbackConsent } from '@/lib/formbricks/consent';
import {
  getFormbricksPublicAppUrl,
  getFormbricksPublicEnvironmentId,
  getFormbricksPublicWorkspaceId,
} from '@/lib/formbricks/public-config';
import { pathnameBlocksFormbricksEntirely } from '@/lib/formbricks/suppression';

let readyPromise: Promise<boolean> | null = null;
let isReady = false;

function legacyCoreScriptUrl(appUrl: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/js/formbricks.umd.cjs`;
}

function loadLegacyCoreScript(appUrl: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.formbricks) return Promise.resolve();

  const src = legacyCoreScriptUrl(appUrl);
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) {
    return new Promise((resolve) => {
      if (window.formbricks) {
        resolve();
        return;
      }
      const timer = window.setInterval(() => {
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
  return isReady;
}

function formbricksMayInitializeOnPage(): boolean {
  if (typeof window === 'undefined') return false;
  if (pathnameBlocksFormbricksEntirely(window.location.pathname)) return false;
  if (!hasFormbricksFeedbackConsent()) return false;
  return true;
}

/** Last js-core fra selvhost (legacy-URL) før @formbricks/js setup — unngår 404 på web.umd.cjs. */
export function ensureFormbricksInitialized(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (!formbricksMayInitializeOnPage()) return Promise.resolve(false);
  if (isReady) return Promise.resolve(true);
  if (readyPromise) return readyPromise;

  const workspaceId = getFormbricksPublicWorkspaceId();
  const environmentId = getFormbricksPublicEnvironmentId();
  const appUrl = getFormbricksPublicAppUrl();
  if (!workspaceId && !environmentId) {
    return Promise.resolve(false);
  }

  readyPromise = (async () => {
    try {
      await loadLegacyCoreScript(appUrl);
      const mod = await import('@formbricks/js');
      const formbricks = mod.default as typeof formbricksType;
      const setupConfig = workspaceId
        ? { appUrl, workspaceId, prefetch: false as const }
        : { appUrl, environmentId: environmentId!, prefetch: false as const };
      await formbricks.setup(setupConfig);
      isReady = Boolean(window.formbricks);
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
  isReady = false;
  readyPromise = null;
  if (typeof window !== 'undefined') {
    window.formbricks = undefined;
  }
}