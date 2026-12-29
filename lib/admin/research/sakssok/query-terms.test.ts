import assert from 'node:assert/strict';
import {
  createRelevanceProfile,
  textRelevanceScore,
  passesRelevanceThreshold,
} from '@/lib/admin/research/sakssok/query-terms';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';

const corpusHays = [
  'Grønt lys for delvis selv-kjørende Teslaer i EU etter godkjenning',
  'Ny studie om potter og planter i hagen',
  'Kontakt oss for mer informasjon',
];
const vocab = buildCorpusVocabulary(corpusHays);
const query = 'Tesla FSD godkjenning i Norge';
const profile = createRelevanceProfile({
  corpusHays,
  query,
  extraTerms: [],
  corpusVocabulary: vocab,
});

const approvalHeadline =
  'Grønt lys for delvis selv-kjørende Teslaer i EU etter at EU godkjenner Teslas system';

assert.ok(
  textRelevanceScore(approvalHeadline, profile) >= 0.35,
  'expected relevant Tesla headline to score high',
);

assert.ok(!passesRelevanceThreshold('Ta kontakt med oss om gulvbelegg', profile));

const ulvProfile = createRelevanceProfile({
  corpusHays: ['Ulvejakt og lisensfelling', 'Gulvbelegg i skolen'],
  query: 'ulvejakt lisensfelling',
  corpusVocabulary: buildCorpusVocabulary(['Ulvejakt og lisensfelling', 'Gulvbelegg i skolen']),
});
assert.ok(!passesRelevanceThreshold('Gulvbelegg i skolen', ulvProfile));

console.log('query-terms.test.ts: ok');