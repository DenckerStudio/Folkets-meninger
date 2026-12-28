import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const checkout = readFileSync(new URL('./checkout/route.ts', import.meta.url), 'utf8');
const donate = readFileSync(new URL('./donate/route.ts', import.meta.url), 'utf8');

assert.match(checkout, /parseStemmePlusSubscriptionAmountNok/);
assert.match(checkout, /amountNok: parsed\.amountNok/);
assert.match(checkout, /ownUserHasStemmePlus/);
assert.match(checkout, /blockIfStemmePlusPurchasesPaused/);
assert.doesNotMatch(donate, /getUser\(\)[\s\S]*stemme_plus/);
assert.match(donate, /parseOneTimeDonationAmountNok/);
assert.match(donate, /createOneTimeDonationCheckoutSession/);
assert.doesNotMatch(donate, /subscription_tier/);
assert.doesNotMatch(donate, /applyStripeSubscriptionToUser/);

console.log('app/api/stemme-plus/checkout-route.test.ts: ok');