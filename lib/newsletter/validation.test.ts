import assert from 'node:assert/strict';
import {
  isValidNewsletterEmail,
  normalizeNewsletterEmail,
} from './validation';

assert.equal(normalizeNewsletterEmail('  Test@Example.COM  '), 'test@example.com');
assert.equal(isValidNewsletterEmail('test@example.com'), true);
assert.equal(isValidNewsletterEmail('not-an-email'), false);
assert.equal(isValidNewsletterEmail(''), false);

console.log('lib/newsletter/validation.test.ts: ok');