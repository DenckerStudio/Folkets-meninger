import assert from 'node:assert/strict';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import {
  extractDistinctiveTermWindows,
  haystackLacksDistinctiveSubjectTerms,
  SAKSSOK_LLM_BODY_MAX_CHARS,
} from '@/lib/admin/research/sakssok/stortinget-body-text';
import { passesStortingetFetchedBodyRelevance } from '@/lib/admin/research/sakssok/hit-relevance';

const ulvProfile = createRelevanceProfile({
  corpusHays: ['Ulvejakt og rovvilt'],
  query: 'ulvejakt',
});

const padding = 'fyllestekst uten emne. '.repeat(8_500);
const topic =
  ' Komiteen vurderer lisensfelling og bestandsmål for ulv i norsk utmark. Ulveforvaltning og ulv i Hedmark. ';
const full = padding + topic + padding;
assert.ok(full.length > 170_000);
assert.ok(!full.slice(0, 80_000).includes(' ulv '));
assert.ok(haystackContainsVariant(full, 'ulv'));

assert.ok(!haystackLacksDistinctiveSubjectTerms(full, ulvProfile));
assert.ok(passesStortingetFetchedBodyRelevance(full, ulvProfile));

const windowed = extractDistinctiveTermWindows(full, ulvProfile, 12_000);
assert.ok(windowed.length <= 12_000);
assert.ok(windowed.includes('ulv'));
assert.ok(!windowed.startsWith('fyllestekst'));

const headOnly = full.slice(0, SAKSSOK_LLM_BODY_MAX_CHARS);
assert.ok(!passesStortingetFetchedBodyRelevance(headOnly, ulvProfile));

console.log('stortinget-body-text.test.ts: ok');