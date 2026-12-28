import assert from 'node:assert/strict';
import { getStortingetHoringPageUrl, getStortingetSakUrl } from '@/lib/stortinget-horinger';
import {
  argumentSourceMatchesIssueId,
  exactSakIdsFromArgumentSource,
} from '@/lib/admin/research/argument-maps/issue-source-match';

assert.ok(
  argumentSourceMatchesIssueId(
    {
      title: 'Stortinget',
      url: getStortingetSakUrl('103102'),
      sourceType: 'ekstern',
    },
    '103102',
  ),
);

const hearingUrl = getStortingetHoringPageUrl('998877');
assert.equal(
  argumentSourceMatchesIssueId(
    { title: 'Høring', url: hearingUrl, sourceType: 'ekstern' },
    '998877',
  ),
  false,
);
assert.deepEqual(
  exactSakIdsFromArgumentSource({
    title: 'Høring',
    url: hearingUrl,
    sourceType: 'ekstern',
  }),
  [],
);

assert.ok(
  argumentSourceMatchesIssueId(
    { title: 'Sak', url: '103102', sourceType: 'merknad' },
    '103102',
  ),
);

assert.equal(
  argumentSourceMatchesIssueId(
    { title: '103102', url: 'https://example.com/doc', sourceType: 'ekstern' },
    '103102',
  ),
  false,
);

assert.equal(
  argumentSourceMatchesIssueId(
    { title: 'Lenke', url: '/saker/ignore', sourceType: 'innlegg' },
    '999',
  ),
  false,
);

assert.deepEqual(
  exactSakIdsFromArgumentSource({
    title: 'Sak 200365',
    url: 'https://example.com/not-a-sak',
    sourceType: 'ekstern',
  }),
  ['200365'],
);

console.log('lib/admin/research/argument-maps/issue-source-match.test.ts: ok');