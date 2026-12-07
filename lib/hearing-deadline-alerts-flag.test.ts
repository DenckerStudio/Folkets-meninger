import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { isHearingDeadlineAlertsEnabled } from './hearing-deadline-alerts-flag';

test('isHearingDeadlineAlertsEnabled returns false when env variable is undefined', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;
  
  try {
    delete process.env.HEARING_DEADLINE_ALERTS_ENABLED;
    assert.equal(isHearingDeadlineAlertsEnabled(), false);
  } finally {
    process.env.HEARING_DEADLINE_ALERTS_ENABLED = originalEnv;
  }
});

test('isHearingDeadlineAlertsEnabled returns true for "true", "TRUE", " 1 ", and "yes"', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;
  
  try {
    // Test various truthy values
    const truthyValues = ['true', 'TRUE', ' 1 ', 'yes'];
    
    for (const value of truthyValues) {
      process.env.HEARING_DEADLINE_ALERTS_ENABLED = value;
      assert.equal(isHearingDeadlineAlertsEnabled(), true, `Expected true for value: "${value}"`);
    }
  } finally {
    process.env.HEARING_DEADLINE_ALERTS_ENABLED = originalEnv;
  }
});

test('isHearingDeadlineAlertsEnabled returns false for "false", "0", "", and "nei"', () => {
  const originalEnv = process.env.HEARING_DEADLINE_ALERTS_ENABLED;
  
  try {
    // Test various falsy values
    const falsyValues = ['false', '0', '', 'nei'];
    
    for (const value of falsyValues) {
      process.env.HEARING_DEADLINE_ALERTS_ENABLED = value;
      assert.equal(isHearingDeadlineAlertsEnabled(), false, `Expected false for value: "${value}"`);
    }
  } finally {
    process.env.HEARING_DEADLINE_ALERTS_ENABLED = originalEnv;
  }
});
