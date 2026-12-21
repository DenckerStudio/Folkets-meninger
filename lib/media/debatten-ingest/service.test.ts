import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DebattenAppearance } from '@/lib/media/debatten-ingest/ops-schema';
import { dedupeDebattenAppearances } from '@/lib/media/debatten-ingest/service';

const serviceSrc = readFileSync(join(process.cwd(), 'lib/media/debatten-ingest/service.ts'), 'utf8');
const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/media/debatten-ingest/route.ts'),
  'utf8',
);

assert.match(serviceSrc, /onConflict: 'politician_id,source,episode_prf_id,topic'/);
assert.match(serviceSrc, /upsertTopicExternalSignals/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /signal_upserted/);

const base: DebattenAppearance = {
  politician_id: '900',
  source: 'nrk_debatten',
  episode_prf_id: 'PRF1',
  episode_title: 'Sending',
  air_date: '2026-12-01',
  topic: 'Klima',
  summary_stance: 'Kort oppsummert standpunkt.',
  source_url: 'https://tv.nrk.no/program/debatten/PRF1',
};

const deduped = dedupeDebattenAppearances([base, { ...base }, { ...base, topic: 'Energi' }]);
assert.equal(deduped.skipped, 1);
assert.equal(deduped.unique.length, 2);

const allDupes = dedupeDebattenAppearances([base, { ...base }]);
assert.equal(allDupes.skipped, 1);
assert.equal(allDupes.unique.length, 1);

console.log('lib/media/debatten-ingest/service.test.ts ok');