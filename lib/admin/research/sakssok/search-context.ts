import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import {
  deterministicQueryExpansion,
  proposeLegalSearchHintsWithLocalAi,
  proposeQueryExpansionWithLocalAi,
  type LegalSearchHints,
} from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile, type SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { StortingetSak, StortingetSakDetail } from '@/lib/stortinget';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { loadAllFagmedierArticles } from '@/lib/admin/research/fagmedier/service';
import { fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';

export type SakssokJobSearchContext = {
  problemStatement: string;
  fagmedierArticles: FagmedierArticleRow[];
  fagmedierError: string | null;
  fagmedierTruncated: boolean;
  corpusHays: string[];
  corpusVocabulary: Set<string>;
  problemExtraTerms: string[];
  problemProfile: SakssokRelevanceProfile;
  newsContext: SakssokSourceHit[];
  legalHints: LegalSearchHints;
  /** Engelske fulltekstspørringer brukt mot EUR-Lex (til dossier-filter). */
  eurLexEnglishQueries: string[];
  /** Skriftlige spørsmål hentes én gang per jobb — gjenbrukes på tvers av del-søk. */
  stortingetSporsmalHits?: Promise<SakssokSourceHit[]>;
  /** Saker per sesjon og sak-detaljer caches én gang per jobb (sak→publikasjon). */
  stortingetSakerBySession?: Map<string, Promise<StortingetSak[]>>;
  stortingetSakDetailById?: Map<string, Promise<StortingetSakDetail | null>>;
};

export function profileForSubSearch(
  ctx: SakssokJobSearchContext,
  subQuery: string,
): SakssokRelevanceProfile {
  const trimmed = subQuery.trim() || ctx.problemStatement;
  const extra = deterministicQueryExpansion(trimmed, ctx.corpusVocabulary);
  const profile = createRelevanceProfile({
    corpusHays: ctx.corpusHays,
    query: trimmed,
    extraTerms: extra,
    corpusVocabulary: ctx.corpusVocabulary,
  });
  return {
    ...profile,
    subjectConceptIds: ctx.problemProfile.subjectConceptIds,
    subjectMatter: ctx.problemProfile.subjectMatter,
  };
}

export async function createSakssokJobSearchContext(
  problemStatement: string,
): Promise<SakssokJobSearchContext> {
  const loaded = await loadAllFagmedierArticles({ forceRefresh: true });
  const fagmedierError = loaded.tableMissing
    ? 'Fagmedier-tabellen (folkets_fagmedier) kunne ikke lastes'
    : null;
  const fagmedierArticles = loaded.tableMissing ? [] : loaded.rows;
  const corpusHays = fagmedierArticles.map(
    (row) => `${row.tittel} ${row.ingress} ${row.omrade}`,
  );
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);

  const aiExtra = await proposeQueryExpansionWithLocalAi(problemStatement);
  const problemExtraTerms = [
    ...new Set([
      ...(aiExtra ?? []),
      ...deterministicQueryExpansion(problemStatement, corpusVocabulary),
    ]),
  ];
  const problemProfile = createRelevanceProfile({
    corpusHays,
    query: problemStatement,
    extraTerms: problemExtraTerms,
    corpusVocabulary,
  });
  const legalHints =
    (await proposeLegalSearchHintsWithLocalAi(problemStatement)) ?? {
      norwegianTerms: [],
      lawTitles: [],
      englishTerms: [],
    };

  const newsContext = fagmedierRowsToHits({
    articles: fagmedierArticles,
    query: problemStatement,
    extraTerms: problemExtraTerms,
    profile: problemProfile,
    limit: 12,
  });

  return {
    problemStatement,
    fagmedierArticles,
    fagmedierError,
    fagmedierTruncated: loaded.truncated,
    corpusHays,
    corpusVocabulary,
    problemExtraTerms,
    problemProfile,
    newsContext,
    legalHints,
    eurLexEnglishQueries: [],
  };
}