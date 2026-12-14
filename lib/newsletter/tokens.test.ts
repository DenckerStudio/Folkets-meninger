import assert from 'node:assert/strict';
import {
  NEWSLETTER_CONFIRM_TTL_MS,
  generateNewsletterToken,
  hashNewsletterToken,
  isNewsletterConfirmationExpired,
  newsletterConfirmationExpiresAt,
} from './tokens';

assert.ok(generateNewsletterToken().length >= 32);
const a = generateNewsletterToken();
const b = generateNewsletterToken();
assert.notEqual(a, b);

const token = 'test-secret-token';
const hash = hashNewsletterToken(token);
assert.equal(hash.length, 64);
assert.equal(hashNewsletterToken(token), hash);
assert.notEqual(hashNewsletterToken('other'), hash);

const t0 = 1_700_000_000_000;
const exp = newsletterConfirmationExpiresAt(t0);
assert.equal(exp.getTime(), t0 + NEWSLETTER_CONFIRM_TTL_MS);
assert.equal(isNewsletterConfirmationExpired(exp.toISOString(), t0 + NEWSLETTER_CONFIRM_TTL_MS), true);
assert.equal(isNewsletterConfirmationExpired(exp.toISOString(), t0 + NEWSLETTER_CONFIRM_TTL_MS - 1), false);
assert.equal(isNewsletterConfirmationExpired(null), true);

console.log('lib/newsletter/tokens.test.ts: ok');