import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import { stortingetPublicationHasSubstance } from '@/lib/admin/research/sakssok/source-fulltext';
import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) =>
  readFileSync(join(__dirname, 'fixtures/live-fetch', name), 'utf8');

const INNST_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-120s/';
const DOK8_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-012s/';

assert.equal(exportIdFromPublicationUrl(INNST_URL), 'inns-202627-120s');
assert.equal(exportIdFromPublicationUrl(DOK8_URL), 'dok8-202627-012s');

const innstDefault = fixture('innst120-default.txt');
const innstAll = fixture('innst120-all.txt');
const dok8 = fixture('dok8-default.txt');

assert.equal(stortingetPublicationHasSubstance(innstDefault), false);
assert.equal(stortingetPublicationHasSubstance(innstAll), true);
assert.equal(stortingetPublicationHasSubstance(dok8), true);
assert.ok(innstAll.includes('Komiteens merknader'));
assert.ok(dok8.includes('Bakgrunn'));

assert.equal(decodeHtmlEntities('3&#xa0;500 kg'), '3 500 kg');
assert.equal(decodeHtmlEntities('&aring;'), 'å');

async function run() {
  const runLive = process.env.SAKSSOK_LIVE_FETCH_TEST === '1';
  if (runLive) {
    const { fetchSakssokSourceFullText } = await import(
      '@/lib/admin/research/sakssok/source-fulltext'
    );
    for (const url of [INNST_URL, DOK8_URL]) {
      const page = await fetchSakssokSourceFullText({
        id: 'live',
        title: 'test',
        url,
        domain: 'stortinget.no',
        snippet: '',
        publishedAt: null,
        sourceType: 'stortinget',
      });
      assert.equal(page.unreadable, false, url);
      assert.ok(page.text.length > 2_000, url);
      assert.equal(stortingetPublicationHasSubstance(page.text), true, url);
      assert.equal(page.strategy, 'stortinget_api_html', url);
    }
    console.log('source-fulltext.test.ts: live fetch ok');
  } else {
    console.log('source-fulltext.test.ts: ok (set SAKSSOK_LIVE_FETCH_TEST=1 for live)');
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});