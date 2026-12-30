import assert from 'node:assert/strict';
import { stortingetSkriftligSporsmalPublicUrl } from '@/lib/stortinget-sporsmal/public-url';

assert.equal(
  stortingetSkriftligSporsmalPublicUrl(127642),
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642',
);

console.log('stortinget-sporsmal/public-url.test.ts: ok');