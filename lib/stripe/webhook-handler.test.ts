import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type Stripe from 'stripe';

const routeSrc = readFileSync(
  new URL('../../app/api/webhooks/stripe/route.ts', import.meta.url),
  'utf8',
);
const handlerSrc = readFileSync(new URL('./webhook-handler.ts', import.meta.url), 'utf8');

assert.match(routeSrc, /getStripeWebhookVerificationClient/);
assert.match(routeSrc, /isStripeWebhookConfigured/);
assert.match(handlerSrc, /checkout\.session\.async_payment_succeeded/);
assert.match(handlerSrc, /getStripeSubscriptionClient/);
assert.match(handlerSrc, /subscriptions\.retrieve/);

console.log('lib/stripe/webhook-handler.test.ts ok');