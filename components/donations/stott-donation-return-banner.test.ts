import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  readStottDonateReturnFromSearch,
  stripDonateQueryFromSearch,
} from '@/components/donations/stott-donation-return-banner';

assert.equal(readStottDonateReturnFromSearch('?donate=success'), 'success');
assert.equal(readStottDonateReturnFromSearch('?donate=cancel'), 'cancel');
assert.equal(readStottDonateReturnFromSearch('?foo=1'), null);

assert.equal(stripDonateQueryFromSearch('?donate=success'), '');
assert.equal(stripDonateQueryFromSearch('?donate=success&foo=1'), '?foo=1');
assert.equal(stripDonateQueryFromSearch('?foo=1'), '?foo=1');

const clientSrc = readFileSync(
  new URL('./stott-donation-client.tsx', import.meta.url),
  'utf8',
);
const pageSrc = readFileSync(
  new URL('../../app/stott/page.tsx', import.meta.url),
  'utf8',
);
assert.match(clientSrc, /donateReturn/);
assert.match(pageSrc, /donateReturn/);

console.log('components/donations/stott-donation-return-banner.test.ts ok');