import assert from 'node:assert/strict';
import { STEMME_PLUS_MONTHLY_PRICE_NOK } from '@/lib/stemme-plus/constants';
import { formatStemmePlusMonthlyPrice } from '@/lib/stemme-plus/public-page';

import { STEMME_PLUS_SUBSCRIPTION_MIN_NOK } from '@/lib/stemme-plus/amount-nok';

assert.match(
  formatStemmePlusMonthlyPrice(),
  new RegExp(`fra ${STEMME_PLUS_SUBSCRIPTION_MIN_NOK} kr per måned`),
);
assert.match(formatStemmePlusMonthlyPrice(), new RegExp(String(STEMME_PLUS_MONTHLY_PRICE_NOK)));

console.log('stemme-plus/public-page.test.ts: ok');