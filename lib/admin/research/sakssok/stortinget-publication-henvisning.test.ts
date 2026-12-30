import assert from 'node:assert/strict';
import {
  henvisningSearchTokensForPublicationUrl,
  sakListingReferencesPublicationUrl,
} from '@/lib/admin/research/sakssok/stortinget-publication-henvisning';

const url =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2024-2025/inns-202425-115s/';
const tokens = henvisningSearchTokensForPublicationUrl(url);
assert.ok(tokens.some((t) => /115\s*s/i.test(t)));
assert.ok(
  sakListingReferencesPublicationUrl(
    'Meld. St. 35 (2023-2024), Innst. 115 S (2024-2025)',
    url,
  ),
);

console.log('stortinget-publication-henvisning.test.ts: ok');