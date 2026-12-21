import assert from 'node:assert/strict';
import {
  parseOneTimeDonationAmountNok,
  parseStemmePlusSubscriptionAmountNok,
} from '@/lib/stemme-plus/amount-nok';

assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: 30 }).ok, true);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: 10000 }).ok, true);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: 29 }).ok, false);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: 10001 }).ok, false);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: 59.5 }).ok, false);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: '59' }).ok, true);
assert.equal(parseStemmePlusSubscriptionAmountNok({ amountNok: '59.0' }).ok, false);

assert.equal(parseOneTimeDonationAmountNok({ amountNok: 50000 }).ok, true);
assert.equal(parseOneTimeDonationAmountNok({ amountNok: 50001 }).ok, false);
assert.equal(parseOneTimeDonationAmountNok({ amountNok: NaN }).ok, false);

console.log('lib/stemme-plus/amount-nok.test.ts: ok');