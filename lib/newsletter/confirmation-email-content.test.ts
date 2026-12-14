import assert from 'node:assert/strict';
import { buildNewsletterConfirmationEmailContent } from './confirmation-email-content';

const confirmUrl = 'https://www.folkets-meninger.no/api/newsletter/confirm?token=abc';
const unsubscribeUrl = 'https://www.folkets-meninger.no/api/newsletter/unsubscribe?token=xyz';

const content = buildNewsletterConfirmationEmailContent({ confirmUrl, unsubscribeUrl });

assert.match(content.html, /melde deg av/);
assert.ok(content.html.includes(unsubscribeUrl));
assert.ok(content.text.includes(unsubscribeUrl));
assert.equal(content.listUnsubscribe, unsubscribeUrl);

console.log('lib/newsletter/confirmation-email-content.test.ts: ok');