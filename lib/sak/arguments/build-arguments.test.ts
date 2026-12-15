import assert from 'node:assert/strict';
import { buildSakArgumentsBundle } from '@/lib/sak/arguments/build-arguments';
import { extractMerknadArguments } from '@/lib/sak/arguments/extract-merknader';
import { sakItemsFromArgumentMapRows } from '@/lib/sak/arguments/from-argument-map';

const merknad = extractMerknadArguments('200192', [
  {
    document_id: 'inns-1',
    chunk_index: 0,
    content:
      '## Komiteens merknader\nAp: Vi går inn for hovedlinjen i forslaget om sikkerhet i nærskolen.\nFrP – står imot at ordningen innføres uten evaluering.',
    metadata: { section_title: 'Komiteens merknader', document_title: 'Innstilling' },
  },
]);
assert.equal(merknad.length, 2);

const mapItems = sakItemsFromArgumentMapRows('for', [
  {
    argument: 'Mer støtte til kommuner gir tryggere skolevei.',
    innlegg_count: 3,
    sources: [{ title: 'Høringssvar', url: 'https://example.com/a', source_type: 'ekstern' }],
  },
]);
assert.equal(mapItems.length, 1);
assert.equal(mapItems[0]?.supportCount, 3);

const bundle = buildSakArgumentsBundle({
  sakId: '200192',
  merknadChunks: [],
  mapForItems: mapItems,
  mapMotItems: [],
});
assert.ok(bundle.for.length >= 1);

console.log('lib/sak/arguments/build-arguments.test.ts: ok');