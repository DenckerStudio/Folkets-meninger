import assert from 'node:assert/strict';
import { matchPostUpdateEventToPost } from '@/lib/blog/post-update-event-match';

const post = {
  slug: 'test-innlegg',
  sourceEvent: 'research_topic:abc',
  relatedSakIds: ['103102', '103200'],
  relatedHoringIds: ['10005964'],
  postSourceUrls: ['https://www.regjeringen.no/no/dokumenter/prop-133-l-2024-2025/id123/'],
};

assert.equal(
  matchPostUpdateEventToPost({ kind: 'stortinget_sak', sakId: '103102' }, post).ok,
  true,
);

const mismatch = matchPostUpdateEventToPost({ kind: 'stortinget_sak', sakId: '999999' }, post);
assert.equal(mismatch.ok, false);
if (!mismatch.ok) {
  assert.equal(mismatch.certainty, 'mismatch');
}

const uncertain = matchPostUpdateEventToPost({ kind: 'external', external: null }, post);
assert.equal(uncertain.ok, false);
if (!uncertain.ok) {
  assert.equal(uncertain.certainty, 'uncertain');
}

const externalOk = matchPostUpdateEventToPost(
  {
    kind: 'external',
    external: {
      strongLink: 'shared_post_primary_source_url',
      primarySourceUrl: 'https://www.regjeringen.no/no/dokumenter/prop-133-l-2024-2025/id123/',
    },
  },
  post,
);
assert.equal(externalOk.ok, true);

const externalMismatch = matchPostUpdateEventToPost(
  {
    kind: 'external',
    external: {
      strongLink: 'shared_post_primary_source_url',
      primarySourceUrl: 'https://example.com/annen-artikkel',
    },
  },
  post,
);
assert.equal(externalMismatch.ok, false);

const conflictingAnchors = matchPostUpdateEventToPost(
  {
    kind: 'external',
    sakId: '103102',
    horingId: '10005964',
    external: {
      strongLink: 'shared_sak_id',
      primarySourceUrl: 'https://www.regjeringen.no/no/dokumenter/prop-133-l-2024-2025/id123/',
      anchoredSakId: '103102',
      anchoredHoringId: '10005999',
    },
  },
  post,
);
assert.equal(conflictingAnchors.ok, false);
if (!conflictingAnchors.ok) {
  assert.equal(conflictingAnchors.certainty, 'uncertain');
}

console.log('post-update-event-match.test.ts: ok');