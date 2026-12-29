import assert from 'node:assert/strict';
import { searchAgencyPagesViaSearxng, isSearxngSupplementEnabled } from '@/lib/admin/research/sakssok/searxng-supplement';

assert.equal(typeof isSearxngSupplementEnabled(), 'boolean');

async function run() {
  process.env.WEB_SEARCH_URL = 'http://127.0.0.1:8080/';
  const hits = await searchAgencyPagesViaSearxng('Tesla', {
    fetchImpl: async () =>
      ({
        ok: true,
        json: async () => ({
          results: [
            { title: 'Vegvesen om FSD', url: 'https://www.vegvesen.no/nyhet', content: 'test' },
            { title: 'Random blog', url: 'https://example.com/post', content: 'test' },
          ],
        }),
      }) as Response,
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0]?.domain, 'vegvesen.no');
  console.log('lib/admin/research/sakssok/source-selection.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});