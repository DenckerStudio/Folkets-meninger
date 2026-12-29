import assert from 'node:assert/strict';
import {
  rankLovdataByRelevance,
  scoreLovdataRowRelevance,
  searchLovdataForSubSearch,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import { fuzzyLawTitleMatchScore } from '@/lib/admin/research/sakssok/law-title-match';
import { REVIEW5_LEGAL_HINTS } from '@/lib/admin/research/sakssok/review5-legal-hints';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { profileForSubSearch } from '@/lib/admin/research/sakssok/search-context';
import type { SakssokJobSearchContext } from '@/lib/admin/research/sakssok/search-context';
import { isMeilisearchConfigured } from '@/lib/meilisearch/config';

function minimalCtx(problem: string, corpusHays: string[]): SakssokJobSearchContext {
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);
  const profile = createRelevanceProfile({
    corpusHays,
    query: problem,
    corpusVocabulary,
  });
  return {
    problemStatement: problem,
    fagmedierArticles: [],
    fagmedierError: null,
    fagmedierTruncated: false,
    corpusHays,
    corpusVocabulary,
    problemExtraTerms: [],
    problemProfile: profile,
    newsContext: [],
    legalHints: REVIEW5_LEGAL_HINTS[problem] ?? { norwegianTerms: [], lawTitles: [], englishTerms: [] },
    eurLexEnglishQueries: [],
  };
}

const teslaQuery = 'Tesla FSD godkjenning i Norge';
const teslaHints = REVIEW5_LEGAL_HINTS[teslaQuery]!;

assert.ok(
  fuzzyLawTitleMatchScore(
    'havenergilovet',
    'Forskrift til havenergiloven (havenergilovforskriften)',
  ) >= 0.5,
  'fuzzy title should tolerate havenergilovet typo',
);

const ctx = minimalCtx(teslaQuery, []);
const profile = profileForSubSearch(ctx, teslaQuery);

const bilRow = {
  title: 'Forskrift om godkjenning av bil og tilhenger til bil (bilforskriften)',
  excerpt: 'Typegodkjenning av kjøretøy',
  paragraph: '§ 1-1',
};
const teslaScore = scoreLovdataRowRelevance(bilRow, teslaQuery, [], teslaHints, profile);
assert.ok(teslaScore.keep, 'bilforskrift should pass with REVIEW5 Tesla hints without «tesla» in text');
assert.ok(teslaScore.score > 0.5);

const folketrygdRow = {
  title: 'Lov om folketrygd (folketrygdloven)',
  excerpt: 'Sykepenger ytes til medlemmer som er arbeidsufør på grunn av sykdom.',
  chapter_heading: 'Kapittel 8. Sykepenger',
  paragraph: '§ 8-1',
  paragraph_heading: 'Sykepenger',
};
const sykelonnHints = REVIEW5_LEGAL_HINTS.sykelønn!;
const sykScore = scoreLovdataRowRelevance(
  folketrygdRow,
  'sykelønn',
  [],
  sykelonnHints,
  profileForSubSearch(minimalCtx('sykelønn', []), 'sykelønn'),
);
assert.ok(
  sykScore.keep,
  'folketrygdloven should pass with misspelled hint title and sykelønn query',
);

const emptyHints = { norwegianTerms: [], lawTitles: [], englishTerms: [] };
const treslagRow = {
  title: 'Forskrift om utsetting av utenlandske treslag',
  excerpt: 'Dette forskrift gjelder i Norge for utsetting av utenlandske treslag.',
  paragraph: '§ 1',
};
const treslagScore = scoreLovdataRowRelevance(
  treslagRow,
  teslaQuery,
  [],
  emptyHints,
  profile,
);
assert.equal(treslagScore.keep, false, 'norge/norsk alone must not keep unrelated law without hints');

async function meiliIntegration() {
  if (!isMeilisearchConfigured()) {
    console.log('legal-search-terms.review5.test.ts: skip Meilisearch integration (not configured)');
    return;
  }

  const subjects = [
    teslaQuery,
    'sykelønn',
    'aldersgrense sosiale medier',
    'vindkraft konsesjon',
  ] as const;

  for (const subject of subjects) {
    const jobCtx = minimalCtx(subject, []);
    const subProfile = profileForSubSearch(jobCtx, subject);
    const hints = REVIEW5_LEGAL_HINTS[subject]!;
    const raw = await searchLovdataForSubSearch({
      searchQuery: subject,
      newsHits: [],
      hints,
      relevanceProfile: subProfile,
      limitPerQuery: 12,
    });
    const ranked = rankLovdataByRelevance(raw, subject, [], hints, subProfile);
    assert.ok(
      ranked.length > 0,
      `expected law hits after filter for ${subject}, raw=${raw.length}`,
    );
    if (subject === teslaQuery) {
      const top = ranked[0]!.title.toLowerCase();
      assert.ok(
        top.includes('bil') || top.includes('kjøretøy') || top.includes('selvkjørende'),
        `Tesla top law should be vehicle-related, got ${top}`,
      );
    }
    if (subject === 'sykelønn') {
      const titles = ranked.slice(0, 5).map((r) => r.title.toLowerCase()).join(' ');
      assert.ok(
        titles.includes('folketrygd') || titles.includes('arbeidsmiljø'),
        `sykelønn top laws should include folketrygd/arbeidsmiljø, got ${titles}`,
      );
    }
  }
}

meiliIntegration()
  .then(() => {
    console.log('legal-search-terms.review5.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });