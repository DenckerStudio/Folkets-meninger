import assert from 'node:assert/strict';
import test from 'node:test';
import { isHearingDeadlineAlertsEnabled } from './hearing-deadline-alerts-flag';

function restoreHearingDeadlineAlertsEnv(original: string | undefined) {
  if (original === undefined) {
    delete process.env.HEARING_DEADLINE_ALERTS_ENABLED;
  } else {
    process.env.HEARING_DEADLINE_ALERTS_ENABLED = original;
  }
}

test('isHearingDeadlineAlertsEnabled returns false when env variable is undefined', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;

  try {
    delete process.env.HEARING_DEADLINE_ALERTS_ENABLED;
    assert.equal(isHearingDeadlineAlertsEnabled(), false);
  } finally {
    restoreHearingDeadlineAlertsEnv(originalEnv);
  }
});

test('isHearingDeadlineAlertsEnabled returns true for "true", "TRUE", " 1 ", and "yes"', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;

  try {
    const truthyValues = ['true', 'TRUE', ' 1 ', 'yes'];

    for (const value of truthyValues) {
      process.env.HEARING_DEADLINE_ALERTS_ENABLED = value;
      assert.equal(isHearingDeadlineAlertsEnabled(), true, `Expected true for value: "${value}"`);
    }
  } finally {
    restoreHearingDeadlineAlertsEnv(originalEnv);
  }
});

test('isHearingDeadlineAlertsEnabled returns false for "false", "0", "", and "nei"', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;

  try {
    const falsyValues = ['false', '0', '', 'nei'];

    for (const value of falsyValues) {
      process.env.HEARING_DEADLINE_ALERTS_ENABLED = value;
      assert.equal(isHearingDeadlineAlertsEnabled(), false, `Expected false for value: "${value}"`);
    }
  } finally {
    restoreHearingDeadlineAlertsEnv(originalEnv);
  }
});
