import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mapPoliticianMediaAppearanceRow } from '@/lib/politician-media/db-map';
import { formatNrkDebattenSourceLabel } from '@/lib/politician-media/nrk-debatten-source-label';

const dbReadSrc = readFileSync(join(process.cwd(), 'lib/politician-media/db-read.ts'), 'utf8');

assert.match(dbReadSrc, /politician_media_appearances/);
assert.match(dbReadSrc, /order\('air_date', \{ ascending: false \}\)/);
assert.match(dbReadSrc, /return \[\]/);

const mapped = mapPoliticianMediaAppearanceRow({
  id: '11111111-1111-4111-8111-111111111111',
  politician_id: '42',
  source: 'nrk_debatten',
  episode_prf_id: 'PRF1',
  episode_title: 'Debatten',
  air_date: '2026-12-01',
  topic: 'Skatt',
  summary_stance: 'Kort standpunkt.',
  source_url: 'https://tv.nrk.no/program/debatten/PRF1',
});

assert.equal(mapped.topic, 'Skatt');
assert.match(formatNrkDebattenSourceLabel('2026-12-01'), /Kilde: NRK Debatten/);

console.log('lib/politician-media/db-read.test.ts ok');