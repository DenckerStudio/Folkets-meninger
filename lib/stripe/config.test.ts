import assert from 'node:assert/strict';
import {
  getStemmePlusAppBaseUrl,
  getStripeRuntimeConfig,
  isStripeDonationCheckoutConfigured,
  isStripeSubscriptionCheckoutConfigured,
  isStripeWebhookConfigured,
  STEMME_PLUS_DEFAULT_APP_BASE_URL,
} from './config';

const keys = [
  'STRIPE_SECRET_KEY',
  'STRIPE_SUBSCRIPTION_SECRET_KEY',
  'STRIPE_DONATIONS_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_STEMME_PLUS_PRICE_ID',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_APP_URL',
] as const;

const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

for (const key of keys) {
  delete process.env[key];
}

assert.equal(getStripeRuntimeConfig().checkoutConfigured, false);

process.env.STRIPE_SECRET_KEY = 'sk_test_123';
assert.equal(getStripeRuntimeConfig().checkoutConfigured, true);
assert.equal(isStripeSubscriptionCheckoutConfigured(), true);
assert.equal(isStripeDonationCheckoutConfigured(), true);
assert.equal(getStripeRuntimeConfig().webhookConfigured, false);
assert.equal(getStripeRuntimeConfig().priceId, null);

delete process.env.STRIPE_SECRET_KEY;
process.env.STRIPE_DONATIONS_SECRET_KEY = 'sk_donate';
assert.equal(isStripeSubscriptionCheckoutConfigured(), false);
assert.equal(isStripeDonationCheckoutConfigured(), true);
assert.equal(isStripeWebhookConfigured(), false);
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_donate';
assert.equal(isStripeWebhookConfigured(), true);
delete process.env.STRIPE_WEBHOOK_SECRET;
process.env.STRIPE_SUBSCRIPTION_SECRET_KEY = 'sk_sub';
assert.equal(isStripeSubscriptionCheckoutConfigured(), true);

process.env.STRIPE_STEMME_PLUS_PRICE_ID = 'price_123';
assert.equal(getStripeRuntimeConfig().priceId, 'price_123');
assert.equal(getStripeRuntimeConfig().checkoutConfigured, true);

assert.equal(getStemmePlusAppBaseUrl(undefined), STEMME_PLUS_DEFAULT_APP_BASE_URL);
assert.equal(getStemmePlusAppBaseUrl(''), STEMME_PLUS_DEFAULT_APP_BASE_URL);
assert.equal(getStemmePlusAppBaseUrl('not-a-url'), STEMME_PLUS_DEFAULT_APP_BASE_URL);
assert.equal(getStemmePlusAppBaseUrl('ftp://example.com'), STEMME_PLUS_DEFAULT_APP_BASE_URL);
assert.equal(
  getStemmePlusAppBaseUrl('https://www.folkets-meninger.no'),
  'https://www.folkets-meninger.no',
);
assert.equal(
  getStemmePlusAppBaseUrl('https://www.folkets-meninger.no/'),
  'https://www.folkets-meninger.no',
);
assert.equal(
  getStemmePlusAppBaseUrl('https://preview.example.com/path'),
  'https://preview.example.com',
);

for (const key of keys) {
  const value = previous[key];
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}

console.log('stripe/config.test.ts: ok');
