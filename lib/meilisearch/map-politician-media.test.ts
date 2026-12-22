import assert from 'node:assert/strict';
import {
  mapPoliticianMediaAppearanceToMeiliDocument,
  NRK_DEBATTEN_SOURCE_LABEL,
} from '@/lib/meilisearch/map-politician-media';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';

const doc = mapPoliticianMediaAppearanceToMeiliDocument(
  {
    id: 'a1',
    politician_id: 'AB123',
    source: 'nrk_debatten',
    episode_title: 'Klimadebatten',
    air_date: '2026-12-01T20:00:00.000Z',
    topic: 'Klima',
    summary_stance: 'Ville satse mer på fornybar energi.',
    source_url: 'https://tv.nrk.no/serie/debatten',
  },
  'Ola Nordmann',
);

assert.equal(doc.kind, 'politiker_media');
assert.match(doc.href, /\/dashboard\/politikere\/AB123\?tab=media$/);
assert.equal(doc.politicianName, 'Ola Nordmann');
assert.equal(doc.sourceLabel, 'NRK Debatten');

const hit = meiliHitToPublicHit(doc as unknown as Record<string, unknown>);
assert.ok(hit);
if (hit) {
  assert.equal(hit.sourceLabel, 'NRK Debatten');
  assert.equal(hit.title, 'Klimadebatten');
}

assert.equal(NRK_DEBATTEN_SOURCE_LABEL, 'NRK Debatten');

console.log('lib/meilisearch/map-politician-media.test.ts ok');