import assert from 'node:assert/strict';
import {
  SIGNUP_PROFILE_QUESTIONS,
  SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE,
} from './signup-profile-config';

const accountIds = SIGNUP_PROFILE_QUESTIONS.filter((q) => q.storage === 'account').map((q) => q.id);
const anonymousIds = SIGNUP_PROFILE_QUESTIONS.filter((q) => q.storage === 'anonymous').map(
  (q) => q.id,
);

assert.deepEqual(accountIds, ['knowledge', 'topics', 'purpose']);
assert.deepEqual(anonymousIds, ['referral', 'fylke', 'age']);
assert.equal(SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE, 5);
assert.ok(SIGNUP_PROFILE_QUESTIONS.every((q) => q.skippable));

console.log('signup-profile-config.test.ts: ok');