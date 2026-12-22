import assert from 'node:assert/strict';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';
import { mapPartyPromiseToMeiliDocument } from '@/lib/meilisearch/map-party-promise';

const doc = mapPartyPromiseToMeiliDocument({
  id: 'p1',
  party_code: 'SV',
  party_name: 'Sosialistisk Venstreparti',
  period: '2025-2029',
  program_title: 'SVs program',
  source_url: 'https://example.com/sv.pdf',
  chapter: 'Klima',
  topic_tags: ['klima', 'energi'],
  promise_text: 'Vi vil stanse nye oljefelt.',
  summary: 'Stans nye oljefelt.',
  created_at: '2026-12-01T10:00:00.000Z',
});

assert.equal(doc.kind, 'party_promise');
assert.equal(doc.entity_type, 'party_promise');
assert.equal(doc.party_code, 'SV');
assert.equal(doc.promise_text, 'Vi vil stanse nye oljefelt.');
assert.equal(doc.href, 'https://example.com/sv.pdf');
assert.deepEqual(doc.topic_tags, ['klima', 'energi']);

const hit = meiliHitToPublicHit(doc as unknown as Record<string, unknown>);
assert.ok(hit);
if (hit) {
  assert.equal(hit.kind, 'party_promise');
  assert.equal(hit.title, 'SVs program');
}

console.log('lib/meilisearch/map-party-promise.test.ts ok');