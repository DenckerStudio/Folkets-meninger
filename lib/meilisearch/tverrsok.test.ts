import assert from 'node:assert/strict';
import {
  normalizeTverrsokQuery,
  parseTverrsokLimit,
  searchTverrsok,
} from '@/lib/meilisearch/tverrsok';

const short = normalizeTverrsokQuery('a');
assert.equal(short.shouldSearch, false);

const ok = normalizeTverrsokQuery(' klima ');
assert.equal(ok.query, 'klima');
assert.equal(ok.shouldSearch, true);

assert.equal(parseTverrsokLimit(null), 12);
assert.equal(parseTverrsokLimit('5'), 5);
assert.equal(parseTverrsokLimit('0'), null);

async function run() {
  const disabled = await searchTverrsok({ query: 'klima', limit: 5 });
  assert.equal(disabled.ok, true);
  if (disabled.ok) {
    assert.equal(disabled.mode, 'disabled');
    assert.deepEqual(disabled.hits, []);
  }

  const hostKey = 'MEILISEARCH_HOST';
  const apiKey = 'MEILISEARCH_API_KEY';
  const prevHost = process.env[hostKey];
  const prevKey = process.env[apiKey];
  process.env[hostKey] = 'https://meili.test';
  process.env[apiKey] = 'test-key';

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/multi-search')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        queries: Array<{ indexUid: string }>;
      };
      assert.equal(body.queries.length, 4);
      return new Response(
        JSON.stringify({
          results: [
            {
              indexUid: 'stortinget_issues',
              hits: [
                {
                  source_id: '42',
                  short_title: 'Test sak',
                  summary: 'Oppsummering',
                  _rankingScore: 0.9,
                },
              ],
            },
            {
              indexUid: 'stortinget_hearings',
              message: 'index not found',
              hits: [],
            },
            { indexUid: 'media_appearances', hits: [] },
            { indexUid: 'blog_posts', hits: [] },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('not found', { status: 404 });
  };

  try {
    const result = await searchTverrsok({ query: 'klima', limit: 5, kindFilter: 'all' });
    assert.equal(result.ok, true);
    if (result.ok && result.mode === 'meilisearch') {
      assert.equal(result.hits.length, 1);
      assert.equal(result.hits[0]?.kind, 'sak');
      assert.equal(result.hits[0]?.title, 'Test sak');
    }

    const filtered = await searchTverrsok({ query: 'klima', limit: 5, kindFilter: 'party_promise' });
    assert.equal(filtered.ok, true);
    if (filtered.ok && filtered.mode === 'meilisearch') {
      assert.deepEqual(filtered.hits, []);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (prevHost === undefined) delete process.env[hostKey];
    else process.env[hostKey] = prevHost;
    if (prevKey === undefined) delete process.env[apiKey];
    else process.env[apiKey] = prevKey;
  }

  console.log('lib/meilisearch/tverrsok.test.ts ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});