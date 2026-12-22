import assert from 'node:assert/strict';
import { parseMeilisearchSyncKinds } from '@/lib/meilisearch/sync-kinds';

const all = parseMeilisearchSyncKinds(undefined);
assert.equal(all.ok, true);
if (all.ok) {
  assert.ok(all.kinds.includes('politiker_media'));
  assert.ok(all.kinds.includes('party_promise'));
}

const subset = parseMeilisearchSyncKinds(['politiker_media', 'sporsmal']);
assert.equal(subset.ok, true);

const bad = parseMeilisearchSyncKinds(['ukjent']);
assert.equal(bad.ok, false);

console.log('app/api/ops/meilisearch/sync/route.test.ts ok');