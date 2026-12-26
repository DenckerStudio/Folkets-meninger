import assert from 'node:assert/strict';
import {
  TRIAL_STANCE_STORAGE_KEY,
  clearTrialStance,
  readTrialStanceForIssue,
  writeTrialStance,
} from '@/lib/stances/trial-stance-storage';

const store: Record<string, string> = {};

const fakeLocalStorage = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => {
    store[key] = value;
  },
  removeItem: (key: string) => {
    delete store[key];
  },
};

const originalWindow = globalThis.window;

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: fakeLocalStorage },
});

try {
  clearTrialStance();
  assert.equal(readTrialStanceForIssue('42'), null);

  writeTrialStance('42', 'enig');
  assert.equal(readTrialStanceForIssue('42'), 'enig');
  assert.equal(readTrialStanceForIssue('99'), null);
  assert.ok(store[TRIAL_STANCE_STORAGE_KEY]);

  clearTrialStance();
  assert.equal(readTrialStanceForIssue('42'), null);
} finally {
  if (originalWindow === undefined) {
    Reflect.deleteProperty(globalThis, 'window');
  } else {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  }
}

console.log('lib/stances/trial-stance-storage.test.ts: ok');