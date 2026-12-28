import assert from 'node:assert/strict';
import { verifyPostUpdateEventReference } from '@/lib/blog/post-update-event-verify';

const post = {
  slug: 'test',
  sourceEvent: 'research_topic:abc',
  relatedSakIds: ['103102'],
  relatedHoringIds: ['10005964'],
  postSourceUrls: ['https://www.regjeringen.no/no/dokument/prop-133/'],
};

const corpus =
  'Saken 103102 ble votert over 2026-12-20. Kilde https://www.regjeringen.no/no/dokument/prop-133/';

const originalFetch = globalThis.fetch;

void (async () => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/voteringer')) {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    return originalFetch(input);
  }) as typeof fetch;

  try {
    const wrongVote = await verifyPostUpdateEventReference({
      reference: {
        provider: 'stortinget',
        kind: 'votering',
        sak_id: '103102',
        votering_id: '99999',
      },
      post,
      sourceCorpus: corpus,
      sourceUrls: ['https://www.stortinget.no/'],
    });
    assert.equal(wrongVote.ok, false);
    if (!wrongVote.ok) {
      assert.equal(wrongVote.certainty, 'mismatch');
    }

    const unrelatedSakOnPost = await verifyPostUpdateEventReference({
      reference: {
        provider: 'stortinget',
        kind: 'votering',
        sak_id: '103102',
        votering_id: '1',
      },
      post: { ...post, relatedSakIds: ['103102'] },
      sourceCorpus: corpus,
      sourceUrls: [],
    });
    assert.equal(unrelatedSakOnPost.ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log('post-update-event-verify.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});