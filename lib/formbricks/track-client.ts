'use client';

import type { FormbricksActionCode } from '@/lib/formbricks/actions';
import { ensureFormbricksInitialized } from '@/lib/formbricks/bootstrap';
import { hasFormbricksFeedbackConsent } from '@/lib/formbricks/consent';
import {
  canShowAutomaticFormbricksSurvey,
  recordAutomaticFormbricksSurveyDismissed,
  recordAutomaticFormbricksSurveyShown,
} from '@/lib/formbricks/frequency-caps';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import {
  isFormbricksSuppressedForAutomaticSurveys,
  pathnameBlocksFormbricksAutomatic,
} from '@/lib/formbricks/suppression';

const AUTOMATIC_ACTIONS: ReadonlySet<FormbricksActionCode> = new Set([
  'poll_voted',
  'opinion_submitted',
  'sak_viewed',
  'blogg_read',
  'first_poll_voted',
]);

let surveyHooksRegistered = false;

function registerSurveyLifecycleHooks(): void {
  if (surveyHooksRegistered || typeof window === 'undefined') return;
  surveyHooksRegistered = true;

  void ensureFormbricksInitialized().then((ready) => {
    if (!ready) return;
    void import('@formbricks/js').then((mod) => {
      mod.default.on('formbricks_survey_shown', () => {
        recordAutomaticFormbricksSurveyShown();
      });
      mod.default.on('formbricks_survey_closed', () => {
        recordAutomaticFormbricksSurveyDismissed();
      });
    });
  });
}

async function mayFireAutomaticAction(code: FormbricksActionCode): Promise<boolean> {
  await Promise.resolve();
  if (typeof window === 'undefined') return false;
  if (!hasFormbricksFeedbackConsent()) return false;
  if (pathnameBlocksFormbricksAutomatic(window.location.pathname)) return false;
  if (isFormbricksSuppressedForAutomaticSurveys()) return false;
  if (!AUTOMATIC_ACTIONS.has(code)) return true;
  return canShowAutomaticFormbricksSurvey().allowed;
}

/**
 * Sender anonyme handlingshendelser til Formbricks uten bruker-ID eller annen PII.
 * No-op når SDK ikke er konfigurert, samtykke mangler, eller frekvensgrenser blokkerer popup-undersøkelser.
 */
export function trackFormbricksAction(code: FormbricksActionCode): void {
  if (!isFormbricksEnabled() || typeof window === 'undefined') {
    return;
  }

  void (async () => {
    if (!(await mayFireAutomaticAction(code))) return;

    registerSurveyLifecycleHooks();

    const ready = await ensureFormbricksInitialized();
    if (!ready || !(await mayFireAutomaticAction(code))) return;

    try {
      const mod = await import('@formbricks/js');
      if (!(await mayFireAutomaticAction(code))) return;
      await mod.default.track(code);
    } catch {
      // SDK-feil skal ikke påvirke kjerneflyt
    }
  })();
}

/** blogg_read og andre lesehendelser — ikke popup-kap om inline bruker egen komponent. */
export function trackFormbricksReadCompleteAction(code: FormbricksActionCode): void {
  trackFormbricksAction(code);
}