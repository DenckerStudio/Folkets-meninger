import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pageSrc = readFileSync(join(process.cwd(), 'app/dashboard/innsikt/page.tsx'), 'utf8');

assert.match(pageSrc, /INNSIKT_NON_REPRESENTATIVE_DISCLAIMER/);
assert.match(pageSrc, /InnsiktFolkMenerNaa/);
assert.match(pageSrc, /InnsiktPollFylke/);
assert.match(pageSrc, /InnsiktUmamiWeekly/);
assert.match(pageSrc, /routes\.apneData/);
assert.match(pageSrc, /ikke representativt|INNSIKT_NON_REPRESENTATIVE/i);

const folkSrc = readFileSync(
  join(process.cwd(), 'components/innsikt/innsikt-folk-mener-naa.tsx'),
  'utf8',
);
assert.match(folkSrc, /Folket mener nå/);
assert.match(folkSrc, /Folket vs\. Stortingets vedtak/);

console.log('app/dashboard/innsikt/innsikt-page.test.ts: ok');