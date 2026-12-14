import assert from 'node:assert/strict';
import { NEWSLETTER_SUBSCRIBE_OK_RESPONSE } from './constants';

assert.equal(NEWSLETTER_SUBSCRIBE_OK_RESPONSE.ok, true);
assert.ok(NEWSLETTER_SUBSCRIBE_OK_RESPONSE.message.includes('e-post'));

const honeypotBody = JSON.stringify({ ok: true, message: NEWSLETTER_SUBSCRIBE_OK_RESPONSE.message });
const successBody = JSON.stringify(NEWSLETTER_SUBSCRIBE_OK_RESPONSE);
assert.equal(honeypotBody, successBody);

console.log('lib/newsletter/subscribe-response.test.ts: ok');