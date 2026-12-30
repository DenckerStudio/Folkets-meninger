import assert from 'node:assert/strict';
import {
  canonicalSakssokSourceUrl,
  pickPreferredDuplicateHit,
} from '@/lib/admin/research/sakssok/source-url-canonical';

assert.equal(
  canonicalSakssokSourceUrl(
    'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/stortinget/2026-2027/inns-202627-0120/?all=true',
  ),
  canonicalSakssokSourceUrl(
    'https://stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/stortinget/2026-2027/inns-202627-0120/',
  ),
);

const longer = pickPreferredDuplicateHit(
  { url: 'https://a.no/x?all=true', snippet: 'kort' },
  { url: 'https://a.no/x', bodyText: 'mye lengre tekst fra fullside' },
);
assert.match(longer.bodyText ?? '', /mye lengre/);

assert.equal(
  canonicalSakssokSourceUrl('https://www.bt.no/nyheter/i/xRyA8E/article?m=0'),
  canonicalSakssokSourceUrl('https://www.bt.no/nyheter/i/xRyA8E/article'),
);

console.log('source-url-canonical.test.ts: ok');