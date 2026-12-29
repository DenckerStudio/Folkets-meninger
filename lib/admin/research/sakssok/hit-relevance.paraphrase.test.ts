import assert from 'node:assert/strict';
import { mergeEnglishTermsForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterHitsForDossier,
  passesDossierSectionRelevance,
} from '@/lib/admin/research/sakssok/hit-relevance';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const corpus = Array.from({ length: 40 }, (_, i) => `Artikkel ${i} om helt andre temaer`);
const profile = createRelevanceProfile({
  corpusHays: corpus,
  query: 'forbud mot fossilreklame',
});

const paraphrase: SakssokSourceHit = {
  id: 'p1',
  title: 'Reklameforbud for fossil energi vedtatt',
  url: 'https://example.com/fossil',
  domain: 'example.com',
  snippet: 'Kommunestyret vedtok reklameforbud for fossil energi etter lang debatt.',
  sourceType: 'media',
  publishedAt: '2025-03-01',
};

assert.ok(
  passesDossierSectionRelevance(`${paraphrase.title}\n${paraphrase.snippet}`, profile),
);

const eurHit: SakssokSourceHit = {
  id: 'eur1',
  title: 'Regulation on automated driving type approval',
  url: 'https://eur-lex.europa.eu/1',
  domain: 'eur-lex.europa.eu',
  snippet: 'Uniform procedures for type approval of automated driving systems.',
  sourceType: 'eurlex',
  publishedAt: '2022-01-01',
};

const euProfile = createRelevanceProfile({
  corpusHays: corpus,
  query: 'Selvkjørende biler i EU',
});

const kept = filterHitsForDossier([eurHit], euProfile, {
  englishTerms: mergeEnglishTermsForDossierFilter([], [
    'automated driving type approval',
  ]),
});
assert.equal(kept.length, 1);

console.log('lib/admin/research/sakssok/hit-relevance.paraphrase.test.ts: ok');