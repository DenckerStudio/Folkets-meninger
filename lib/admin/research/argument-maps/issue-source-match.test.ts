import assert from 'node:assert/strict';
import {
  argumentSourceMatchesIssueId,
  exactSakIdsFromArgumentSource,
} from '@/lib/admin/research/argument-maps/issue-source-match';

assert.ok(
  argumentSourceMatchesIssueId(
    {
      title: 'Stortinget',
      url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=103102',
      sourceType: 'ekstern',
    },
    '103102',
  ),
);

assert.ok(
  argumentSourceMatchesIssueId(
    { title: 'Sak', url: '103102', sourceType: 'merknad' },
    '103102',
  ),
);

assert.ok(
  argumentSourceMatchesIssueId(
    { title: 'Lenke', url: '/saker/ignore', sourceType: 'innlegg' },
    '999',
  ) === false,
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