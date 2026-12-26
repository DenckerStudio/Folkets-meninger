import assert from 'node:assert/strict';
import { resolvePostAuthDestination } from '@/lib/auth/post-auth-destination';
import { appendLagreStemmeToNext } from '@/lib/auth/stance-save-login';

const newUser = {
  created_at: new Date().toISOString(),
  user_metadata: {},
};

const nextWithLagre = appendLagreStemmeToNext('/dashboard/sak/1');

assert.equal(
  resolvePostAuthDestination(newUser, nextWithLagre),
  nextWithLagre,
  'lagreStemme skips onboarding',
);

assert.match(
  resolvePostAuthDestination(newUser, '/dashboard/saker'),
  /\/auth\/onboarding/,
  'normal next still uses onboarding for new users',
);

console.log('lib/auth/post-auth-destination.test.ts: ok');