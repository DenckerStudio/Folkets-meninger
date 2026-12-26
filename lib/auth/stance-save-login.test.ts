import assert from 'node:assert/strict';
import {
  appendLagreStemmeToNext,
  loginPathForSaveTrialStance,
  nextPathDefersOnboarding,
} from '@/lib/auth/stance-save-login';

assert.equal(nextPathDefersOnboarding('/dashboard/sak/1?lagreStemme=1'), true);
assert.equal(nextPathDefersOnboarding('/dashboard/sak/1'), false);

const merged = appendLagreStemmeToNext('/dashboard/sak/99');
assert.match(merged, /lagreStemme=1/);

const loginPath = loginPathForSaveTrialStance('/dashboard/sak/99');
assert.match(loginPath, /\/auth\/login\?next=/);
assert.match(decodeURIComponent(loginPath), /lagreStemme=1/);

console.log('lib/auth/stance-save-login.test.ts: ok');