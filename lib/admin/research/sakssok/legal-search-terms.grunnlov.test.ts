import assert from 'node:assert/strict';
import {
  rankLovdataByRelevance,
  scoreLovdataRowRelevance,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';

const query = 'grunnloven ytringsfrihet';
const corpusHays = [
  'Grunnloven § 100 sikrer ytringsfrihet i Norge',
  'Stortinget debatterer ytringsfrihet og grunnloven',
];
const profile = createRelevanceProfile({
  corpusHays,
  query,
  corpusVocabulary: buildCorpusVocabulary(corpusHays),
});
const hints: LegalSearchHints = {
  lawTitles: ['grunnloven'],
  norwegianTerms: ['ytringsfrihet', 'meningsytring'],
  englishTerms: [],
};

const grunnlovParagraph = {
  title: 'Grunnlov',
  document_id: 'NL/lov/1814-05-17',
  paragraph: '§100',
  excerpt:
    'Ytringsfrihet skal tilkjennes. Ingen kan holdes rettslig ansvarlig for å ha en ytringspublisert …',
  chapter_heading: 'B. Menneskerettigheter og statens oppgave m.m.',
  paragraph_heading: 'Ytringsfrihet',
};

const scored = scoreLovdataRowRelevance(grunnlovParagraph, query, [], hints, profile);
assert.ok(scored.keep, 'Grunnlov §100 must not be filtered as suspect ordinal');
assert.ok(scored.score > 0.5, `expected meaningful score, got ${scored.score}`);

const ranked = rankLovdataByRelevance(
  [
    grunnlovParagraph,
    {
      title: 'Straffelov',
      paragraph: '§5199',
      excerpt: 'Annen bestemmelse uten ytring.',
    },
  ],
  query,
  [],
  hints,
  profile,
);
assert.equal(ranked[0]?.paragraph, '§100', '§100 should outrank unrelated high-ordinal row');

console.log('legal-search-terms.grunnlov.test.ts: ok');