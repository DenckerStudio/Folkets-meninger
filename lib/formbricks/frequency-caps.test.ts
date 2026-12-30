import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  evaluateAutomaticSurveyCaps,
  emptyAutomaticSurveyHistory,
  FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_30_DAYS,
  FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_VISIT,
  FORMBRICKS_MIN_DAYS_BETWEEN_AUTOMATIC_SURVEYS,
} from '@/lib/formbricks/frequency-caps';

test('allows first automatic survey on a visit', () => {
  const history = emptyAutomaticSurveyHistory(1_000_000);
  const result = evaluateAutomaticSurveyCaps(history, 1_000_000);
  assert.equal(result.allowed, true);
  assert.equal(result.reason, 'ok');
});

test('blocks second automatic survey in same visit', () => {
  const history = {
    ...emptyAutomaticSurveyHistory(1_000_000),
    visitShownCount: FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_VISIT,
  };
  const result = evaluateAutomaticSurveyCaps(history, 1_000_000);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'visit_cap');
});

test('blocks more than two automatic surveys in 30 days', () => {
  const now = 10_000_000_000;
  const history = {
    visitId: 'v1',
    visitShownCount: 0,
    events: [
      { shownAt: now - 5 * 24 * 60 * 60 * 1000 },
      { shownAt: now - 2 * 24 * 60 * 60 * 1000 },
    ],
  };
  const result = evaluateAutomaticSurveyCaps(history, now);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'monthly_cap');
  assert.equal(FORMBRICKS_MAX_AUTOMATIC_SURVEYS_PER_30_DAYS, 2);
});

test('enforces minimum spacing between automatic surveys', () => {
  const now = 20_000_000_000;
  const history = {
    visitId: 'v1',
    visitShownCount: 0,
    events: [{ shownAt: now - 3 * 24 * 60 * 60 * 1000 }],
  };
  const result = evaluateAutomaticSurveyCaps(history, now);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'spacing');
  assert.equal(FORMBRICKS_MIN_DAYS_BETWEEN_AUTOMATIC_SURVEYS, 14);
});