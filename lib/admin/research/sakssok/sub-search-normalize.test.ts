import assert from 'node:assert/strict';
import { anchorSubSearchQuery } from '@/lib/admin/research/sakssok/sub-search-normalize';

assert.match(
  anchorSubSearchQuery(
    'bompenger',
    'paragraf 14-12 og politiske vedtak om bompengefinansiering',
  ),
  /bompenger/i,
);

assert.match(
  anchorSubSearchQuery(
    'forbud mot fossilreklame',
    'EU direktiv og rettsutvikling for begrensning av fossilreklame',
  ),
  /fossilreklame|fossil/i,
);

console.log('lib/admin/research/sakssok/sub-search-normalize.test.ts: ok');