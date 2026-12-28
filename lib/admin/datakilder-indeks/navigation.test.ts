import assert from 'node:assert/strict';
import {
  datakilderIndeksHref,
  resolveAdminDatakilderIndeksTabId,
} from '@/lib/admin/datakilder-indeks/navigation';

assert.equal(resolveAdminDatakilderIndeksTabId(undefined), 'kilder');
assert.equal(resolveAdminDatakilderIndeksTabId('meili'), 'meilisearch');
assert.equal(resolveAdminDatakilderIndeksTabId('embeddings'), 'embeddings');
assert.equal(resolveAdminDatakilderIndeksTabId('ukjent'), 'kilder');

assert.equal(datakilderIndeksHref(), '/dashboard/admin/data/datakilder-indeks');
assert.match(datakilderIndeksHref('meilisearch'), /fane=meilisearch/);

console.log('lib/admin/datakilder-indeks/navigation.test.ts: ok');