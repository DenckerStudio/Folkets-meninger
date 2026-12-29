import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';
import {
  fuzzyLawTitleMatchScore,
  haystackMatchesLegalHintPhrase,
} from '@/lib/admin/research/sakssok/law-title-match';
import { meaningfulQueryTerms, type SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { GENERIC_SEARCH_TERMS, scoreHaystackWithConcepts } from '@/lib/admin/research/sakssok/relevance-scoring';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  expandLovdataHitsWithinMatchedDocuments,
  searchLovdataParagraphsMulti,
  type LovdataMeiliDocument,
} from '@/lib/lovdata/meilisearch-index';

const LAW_STOP = new Set([
  ...GENERIC_SEARCH_TERMS,
  'for',
  'til',
  'med',
  'og',
  'på',
  'av',
  'om',
  'fra',
  'ved',
  'den',
  'det',
  'de',
  'som',
  'kan',
  'skal',
  'har',
  'alle',
  'nye',
  'etter',
  'uten',
  'problem',
  'sak',
  'saker',
  'stortinget',
  'mener',
  'fredag',
  'mandag',
  'tirsdag',
  'onsdag',
  'torsdag',
  'lørdag',
  'søndag',
  'tonn',
]);

const WEEKDAYS = new Set([
  'mandag',
  'tirsdag',
  'onsdag',
  'torsdag',
  'fredag',
  'lørdag',
  'søndag',
]);

function isNoiseLegalToken(token: string): boolean {
  const t = token.toLowerCase();
  if (t.length < 4) return true;
  if (WEEKDAYS.has(t)) return true;
  if (/^(19|20)\d{2}$/.test(t)) return true;
  return LAW_STOP.has(t);
}

function extractLawTitlesFromText(text: string): string[] {
  const out = new Set<string>();
  const patterns = [
    /lov om [^.!?\n]{4,100}/gi,
    /forskrift om [^.!?\n]{4,100}/gi,
    /\b([a-zæøå-]+loven)\b/gi,
    /\b([a-zæøå-]+forskriften)\b/gi,
  ];
  for (const pattern of patterns) {
    const matches = text.matchAll(pattern);
    for (const m of matches) {
      const raw = (m[0] ?? m[1] ?? '').trim().replace(/\s+/g, ' ');
      if (raw.length >= 8 && raw.length <= 120) out.add(raw.toLowerCase());
    }
  }
  return [...out].slice(0, 8);
}

function extractLawTitlesFromHits(newsHits: SakssokSourceHit[]): string[] {
  const titles = new Set<string>();
  for (const hit of newsHits.slice(0, 12)) {
    const hay = `${hit.title} ${hit.snippet} ${hit.bodyText ?? ''}`;
    for (const title of extractLawTitlesFromText(hay)) titles.add(title);
  }
  return [...titles];
}

export type LovdataSearchRow = {
  title: string;
  excerpt: string;
  paragraph: string;
  paragraph_display?: string;
  document_id?: string;
  archive_kind?: 'lov' | 'forskrift';
  chapter_heading?: string;
  section_heading?: string;
  paragraph_heading?: string;
};

export type RankLovdataOptions = {
  resultLimit?: number;
  maxPerDocument?: number;
};

function hintsLargelyEmpty(hints: LegalSearchHints): boolean {
  const titles = hints.lawTitles.filter((t) => t.trim().length >= 4);
  const terms = hints.norwegianTerms.filter((t) => t.trim().length >= 4);
  return titles.length === 0 && terms.length === 0;
}

function isAmendingLawTitle(title: string): boolean {
  const t = title.toLowerCase();
  return (
    /\blov om endringer? i\b/.test(t) ||
    /\bendringslov(en)?\b/.test(t) ||
    /^lov om endring i\b/.test(t)
  );
}

function isDelegationOrFinancingHaystack(hay: string): boolean {
  return /\b(finansiering av|hensikten med loven|ikrafttredelse|delegering|fullmakt|overgangsbestemmelse)\b/i.test(
    hay,
  );
}

function forskriftReferencesHintedLaw(row: LovdataSearchRow, hints: LegalSearchHints): boolean {
  if (row.archive_kind !== 'forskrift') return false;
  const hay = `${row.title} ${row.excerpt}`;
  for (const title of hints.lawTitles) {
    if (/\bforskrift\b/i.test(title)) continue;
    const trimmed = title.trim();
    if (trimmed.length < 6) continue;
    if (haystackContainsVariant(hay, trimmed)) return true;
    if (fuzzyLawTitleMatchScore(trimmed, row.title) >= 0.48) return true;
  }
  return false;
}

function scoreDistinctiveConceptsInHaystack(
  haystack: string,
  profile: SakssokRelevanceProfile,
): { score: number; matched: number } {
  let matched = 0;
  for (const concept of profile.concepts) {
    if (!concept.distinctive) continue;
    const hit = concept.variants.some((variant) => haystackContainsVariant(haystack, variant));
    if (hit) matched += 1;
  }
  return { score: matched * 0.55, matched };
}

function lovdataParagraphHaystack(row: LovdataSearchRow): string {
  const parts = [
    row.chapter_heading,
    row.section_heading,
    row.paragraph_heading,
    row.paragraph,
    row.excerpt,
  ].filter(Boolean);
  return parts.join(' ');
}

function hintConceptTerms(hints: LegalSearchHints): string[] {
  return hints.norwegianTerms
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 4 && !isNoiseLegalToken(t));
}

/** Short Meilisearch queries from query, AI hints and article-derived law titles. */
export function deriveLegalSearchQueries(input: {
  searchQuery: string;
  newsHits: SakssokSourceHit[];
  hints: LegalSearchHints;
  relevanceProfile: SakssokRelevanceProfile;
  corpusVocabulary?: Set<string>;
}): string[] {
  const queries: string[] = [];

  for (const title of [...input.hints.lawTitles, ...extractLawTitlesFromHits(input.newsHits)]) {
    const trimmed = title.trim().slice(0, 80);
    if (trimmed.length >= 8) queries.push(trimmed);
  }

  const queryTokens = meaningfulQueryTerms(input.searchQuery).filter((t) => {
    if (WEEKDAYS.has(t)) return false;
    if (/^(19|20)\d{2}$/.test(t)) return false;
    return t.length >= 3;
  });
  const hintTerms = hintConceptTerms(input.hints);

  const combinedPhrase = [...new Set([...queryTokens, ...hintTerms])].join(' ').trim();
  if (combinedPhrase.length >= 6) queries.push(combinedPhrase.slice(0, 80));

  for (const term of hintTerms) {
    if (term.length >= 5) queries.push(term.slice(0, 80));
  }

  const distinctiveTokens = queryTokens.filter((t) => !GENERIC_SEARCH_TERMS.has(t));

  for (let i = 0; i < queryTokens.length; i += 1) {
    for (let j = i + 1; j < queryTokens.length; j += 1) {
      const a = queryTokens[i];
      const b = queryTokens[j];
      if (GENERIC_SEARCH_TERMS.has(a) && GENERIC_SEARCH_TERMS.has(b)) continue;
      const pair = `${a} ${b}`.trim();
      if (pair.length >= 6) queries.push(pair.slice(0, 80));
    }
  }

  const seenTerms = new Set<string>();
  for (const term of [...distinctiveTokens, ...hintTerms]) {
    if (seenTerms.has(term)) continue;
    seenTerms.add(term);
    if (term.length >= 4 && !GENERIC_SEARCH_TERMS.has(term)) queries.push(term.slice(0, 48));
  }

  if (queries.length === 0) {
    for (const term of meaningfulQueryTerms(input.searchQuery).filter((t) => !isNoiseLegalToken(t))) {
      queries.push(term);
    }
  }

  return [...new Set(queries)].slice(0, 8);
}

export type LovdataRelevanceBreakdown = {
  score: number;
  hintTitleBest: number;
  hintTermHits: number;
  queryConceptScore: number;
  paragraphConceptScore: number;
  matchedDistinctive: number;
  keep: boolean;
};

/** Law-specific relevance: paragraph text and headings, not the news threshold. */
export function scoreLovdataRowRelevance(
  row: LovdataSearchRow,
  searchQuery: string,
  newsHits: SakssokSourceHit[],
  hints: LegalSearchHints,
  newsProfile: SakssokRelevanceProfile,
): LovdataRelevanceBreakdown {
  const paragraphHay = lovdataParagraphHaystack(row);
  const documentHay = `${row.title}`;
  const lawTitles = [...hints.lawTitles, ...extractLawTitlesFromHits(newsHits)];

  let hintTitleBest = 0;
  for (const title of lawTitles) {
    hintTitleBest = Math.max(hintTitleBest, fuzzyLawTitleMatchScore(title, row.title));
    if (haystackContainsVariant(documentHay, title)) {
      hintTitleBest = Math.max(hintTitleBest, 0.85);
    }
  }

  let hintTermHits = 0;
  for (const term of hints.norwegianTerms) {
    if (
      haystackMatchesLegalHintPhrase(paragraphHay, term) ||
      haystackContainsVariant(paragraphHay, term)
    ) {
      hintTermHits += 1;
    }
  }

  const titleConceptScore = scoreHaystackWithConcepts(
    documentHay,
    newsProfile.concepts,
    newsProfile.documentFrequencies,
    newsProfile.corpusSize,
  );
  const paragraphConceptScore = scoreHaystackWithConcepts(
    paragraphHay,
    newsProfile.concepts,
    newsProfile.documentFrequencies,
    newsProfile.corpusSize,
  );
  const chapterHay = row.chapter_heading?.trim() ?? '';
  const chapterConceptScore = chapterHay
    ? scoreHaystackWithConcepts(
        chapterHay,
        newsProfile.concepts,
        newsProfile.documentFrequencies,
        newsProfile.corpusSize,
      )
    : { score: 0, matchedDistinctive: 0 };
  const titleDistinctive = scoreDistinctiveConceptsInHaystack(documentHay, newsProfile);

  let score = paragraphConceptScore.score * 3.2 + titleConceptScore.score * 0.8;
  score += hintTitleBest * 4;
  score += hintTermHits * 2.4;
  score += chapterConceptScore.score * 4.5;
  score += titleDistinctive.score * 3.2;

  if (hintTitleBest >= 0.5 && titleConceptScore.matchedDistinctive >= 1) {
    score += 1.5;
  }
  if (chapterConceptScore.matchedDistinctive >= 1) {
    score += 2.8;
  }
  if (titleDistinctive.matched >= 2) {
    score += 1.4;
  }

  const headingHay = row.paragraph_heading?.trim() ?? '';
  for (const term of hintConceptTerms(hints)) {
    if (haystackContainsVariant(documentHay, term)) score += 2.2;
    if (term.length >= 11 && haystackContainsVariant(documentHay, term)) score += 5.5;
    if (haystackContainsVariant(chapterHay, term)) score += 3.4;
    if (haystackContainsVariant(paragraphHay, term)) score += 1.1;
    if (headingHay && haystackContainsVariant(headingHay, term)) score += 5.2;
  }

  if (titleDistinctive.matched === 0 && hints.lawTitles.length > 0 && hintTitleBest < 0.32) {
    score *= 0.18;
  }
  if (/container/i.test(documentHay) && !haystackContainsVariant(searchQuery, 'container')) {
    score *= 0.12;
  }

  if (hintTitleBest >= 0.72) {
    score += 9;
  } else if (hintTitleBest >= 0.52) {
    score += 4.5;
  }

  const hintsPreferLov = hints.lawTitles.some((t) => /\blov\b/i.test(t) && !/\bforskrift\b/i.test(t));
  if (hintsPreferLov && row.archive_kind === 'forskrift') {
    let lovOnlyHintBest = 0;
    for (const title of hints.lawTitles) {
      if (/\bforskrift\b/i.test(title)) continue;
      lovOnlyHintBest = Math.max(lovOnlyHintBest, fuzzyLawTitleMatchScore(title, row.title));
    }
    if (lovOnlyHintBest < 0.45) score *= 0.09;
    else if (hintTitleBest < 0.45) score *= 0.62;
  }
  if (hintTitleBest < 0.35 && row.archive_kind === 'forskrift') {
    score *= 0.14;
  }
  if (hints.lawTitles.length > 0 && hintTitleBest < 0.38 && hintTermHits > 0) {
    score *= 0.38;
  }
  if (hintTitleBest >= 0.62 && row.archive_kind === 'lov') {
    score += 3.5;
  }
  if (forskriftReferencesHintedLaw(row, hints)) {
    score += 3.2;
  }

  if (row.paragraph.trim().toLowerCase() === 'innledning' && !hintsLargelyEmpty(hints)) {
    score *= 0.06;
  }

  if (isAmendingLawTitle(row.title)) {
    score *= 0.32;
  } else if (isDelegationOrFinancingHaystack(paragraphHay) && chapterConceptScore.matchedDistinctive < 1) {
    score *= 0.45;
  }
  if (
    /finansiering/i.test(chapterHay) &&
    !hintConceptTerms(hints).some((term) => haystackContainsVariant(chapterHay, term))
  ) {
    score *= 0.22;
  }

  const withoutHints = hintsLargelyEmpty(hints);
  const hintDriven = hintTitleBest >= 0.42 || hintTermHits >= 1;
  const subjectDriven =
    paragraphConceptScore.matchedDistinctive >= 1 || titleConceptScore.matchedDistinctive >= 1;

  let keep: boolean;
  if (withoutHints) {
    const strongParagraph =
      paragraphConceptScore.matchedDistinctive >= 2 && paragraphConceptScore.score >= 0.42;
    const strongTitle =
      titleConceptScore.matchedDistinctive >= 2 && titleConceptScore.score >= 0.38;
    keep = strongParagraph && strongTitle;
  } else {
    keep = hintDriven || subjectDriven;
  }

  if (/erstatningsansvar/i.test(row.paragraph_heading ?? '') && paragraphConceptScore.matchedDistinctive < 1) {
    keep = false;
    score *= 0.08;
  }
  if (
    /\(eøs-referanser\)/i.test(documentHay) &&
    paragraphConceptScore.matchedDistinctive < 1 &&
    hintTitleBest < 0.45
  ) {
    keep = false;
    score *= 0.05;
  }

  return {
    score: keep ? score : 0,
    hintTitleBest,
    hintTermHits,
    queryConceptScore: titleConceptScore.score,
    paragraphConceptScore: paragraphConceptScore.score,
    matchedDistinctive: Math.max(
      paragraphConceptScore.matchedDistinctive,
      titleConceptScore.matchedDistinctive,
    ),
    keep,
  };
}

export function rankLovdataByRelevance<T extends LovdataSearchRow>(
  rows: T[],
  searchQuery: string,
  newsHits: SakssokSourceHit[],
  hints: LegalSearchHints,
  relevanceProfile: SakssokRelevanceProfile,
  _corpusVocabulary?: Set<string>,
  options?: RankLovdataOptions,
): T[] {
  const scored = rows.map((row) => ({
    row,
    ...scoreLovdataRowRelevance(row, searchQuery, newsHits, hints, relevanceProfile),
  }));
  scored.sort((a, b) => b.score - a.score);
  const filtered = scored.filter((s) => s.keep && s.score > 0.05);
  const maxPerDocument = options?.maxPerDocument ?? 2;
  const diversified: T[] = [];
  const perDocument = new Map<string, number>();
  for (const entry of filtered) {
    const docKey = entry.row.document_id?.trim() || entry.row.title.trim().toLowerCase();
    const used = perDocument.get(docKey) ?? 0;
    if (used >= maxPerDocument) continue;
    perDocument.set(docKey, used + 1);
    diversified.push(entry.row);
    if (options?.resultLimit && diversified.length >= options.resultLimit) break;
  }
  return diversified;
}

export function findLovdataRankByTitleNeedle<T extends LovdataSearchRow>(
  rows: T[],
  searchQuery: string,
  newsHits: SakssokSourceHit[],
  hints: LegalSearchHints,
  relevanceProfile: SakssokRelevanceProfile,
  titleNeedle: string,
  options?: RankLovdataOptions,
): number | null {
  const ranked = rankLovdataByRelevance(
    rows,
    searchQuery,
    newsHits,
    hints,
    relevanceProfile,
    undefined,
    options,
  );
  const needle = titleNeedle.toLowerCase();
  const idx = ranked.findIndex((row) => row.title.toLowerCase().includes(needle));
  return idx >= 0 ? idx + 1 : null;
}

export async function searchLovdataForSubSearch(input: {
  searchQuery: string;
  newsHits: SakssokSourceHit[];
  hints: LegalSearchHints;
  relevanceProfile: SakssokRelevanceProfile;
  limitPerQuery?: number;
}): Promise<LovdataMeiliDocument[]> {
  const legalQueries = deriveLegalSearchQueries({
    searchQuery: input.searchQuery,
    newsHits: input.newsHits,
    hints: input.hints,
    relevanceProfile: input.relevanceProfile,
  });
  const seed = await searchLovdataParagraphsMulti(legalQueries, input.limitPerQuery ?? 16);
  return expandLovdataHitsWithinMatchedDocuments({
    seedRows: seed,
    hints: input.hints,
    searchQuery: input.searchQuery,
    titleMatchScore: fuzzyLawTitleMatchScore,
    inDocumentLimit: 22,
  });
}

export type EurLexFallbackPlan = { query: string } | { skip: true; reason: string };

export function englishEurLexFallbackPlan(hints: LegalSearchHints): EurLexFallbackPlan {
  const unique = [...new Set(hints.englishTerms.map((t) => t.trim().toLowerCase()))].filter(
    (t) => t.length >= 3 && t.length <= 40,
  );
  if (unique.length === 0) {
    return { skip: true, reason: 'Ingen distinkte engelske søkeord for EUR-Lex-fallback' };
  }
  return { query: unique.slice(0, 2).join(' ') };
}