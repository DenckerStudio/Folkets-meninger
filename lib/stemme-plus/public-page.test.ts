import assert from 'node:assert/strict';
import { STEMME_PLUS_MONTHLY_PRICE_NOK } from '@/lib/stemme-plus/constants';
import { formatStemmePlusMonthlyPrice } from '@/lib/stemme-plus/public-page';

assert.equal(formatStemmePlusMonthlyPrice(), `${STEMME_PLUS_MONTHLY_PRICE_NOK} kr per måned`);

console.log('stemme-plus/public-page.test.ts: ok');