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

  console.log('lib/meilisearch/tverrsok.test.ts ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});