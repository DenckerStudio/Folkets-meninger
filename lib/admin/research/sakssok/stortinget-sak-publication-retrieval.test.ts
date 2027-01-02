import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  buildSakScoringHaystack,
  sakDistinctiveScoringNeedles,
  scoreSakHaystackForNeedles,
} from '@/lib/admin/research/sakssok/stortinget-sak-publication-retrieval';
import type { StortingetSak, StortingetSakDetail } from '@/lib/stortinget';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(__dirname, 'fixtures/ulvejakt-recorded');
const EXTRA = JSON.parse(
  readFileSync(join(FIXTURE, 'ai-expansion.json'), 'utf8'),
) as { extra_terms: string[] };

const vocabulary = new Set(['ulvejakt', 'rovvilt', 'naturmangfold']);
const profile = createRelevanceProfile({
  corpusHays: ['Ulvejakt rovvilt lisensfelling naturmangfold'],
  query: 'ulvejakt lisensfelling',
  extraTerms: EXTRA.extra_terms,
  corpusVocabulary: vocabulary,
});

const needles = sakDistinctiveScoringNeedles(
  profile,
  'ulvejakt lisensfelling',
  EXTRA.extra_terms,
  vocabulary,
  profile.corpusHays,
);

const sak100002 = JSON.parse(
  readFileSync(join(FIXTURE, 'saker-2024-2025.json'), 'utf8'),
) as { saker_liste?: StortingetSak[] };
const listing100002 = sak100002.saker_liste?.find((s) => s.id === 100002);
assert.ok(listing100002, 'sak 100002 i fixture');
const detail100002 = JSON.parse(
  readFileSync(join(FIXTURE, 'sak-100002-detail.json'), 'utf8'),
) as StortingetSakDetail;

const listingHay = buildSakScoringHaystack(listing100002);
const detailHay = buildSakScoringHaystack(listing100002, detail100002);
const listingScore = scoreSakHaystackForNeedles(listingHay, needles);
const detailScore = scoreSakHaystackForNeedles(detailHay, needles);
assert.ok(listingScore > 0, '100002 listing skal score med naturmangfold/expansion');
assert.ok(detailScore >= listingScore, 'detail skal ikke senke score');

console.log('stortinget-sak-publication-retrieval.test.ts: ok');