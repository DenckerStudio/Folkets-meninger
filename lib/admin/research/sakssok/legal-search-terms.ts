import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';
import {
  fuzzyLawTitleMatchScore,
  haystackMatchesLegalHintPhrase,
} from '@/lib/admin/research/sakssok/law-title-match';
import { meaningfulQueryTerms, type SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { GENERIC_SEARCH_TERMS, scoreHaystackWithConcepts } from '@/lib/admin/research/sakssok/relevance-scoring';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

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
  'norge',
  'norsk',
  'norske',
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

function legalTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => !isNoiseLegalToken(t));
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
  const hintTerms = input.hints.norwegianTerms
    .map((t) => t.toLowerCase())
    .filter((t) => !isNoiseLegalToken(t));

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
  matchedDistinctive: number;
  keep: boolean;
};

/** Law-specific relevance: hints and fuzzy titles can qualify a row without user brand names in text. */
export function scoreLovdataRowRelevance(
  row: { title: string; excerpt: string; paragraph: string },
  searchQuery: string,
  newsHits: SakssokSourceHit[],
  hints: LegalSearchHints,
  newsProfile: SakssokRelevanceProfile,
): LovdataRelevanceBreakdown {
  const hay = `${row.title} ${row.paragraph} ${row.excerpt}`;
  const lawTitles = [...hints.lawTitles, ...extractLawTitlesFromHits(newsHits)];

  let hintTitleBest = 0;
  for (const title of lawTitles) {
    hintTitleBest = Math.max(hintTitleBest, fuzzyLawTitleMatchScore(title, row.title));
    if (haystackContainsVariant(hay, title)) {
      hintTitleBest = Math.max(hintTitleBest, 0.85);
    }
  }

  let hintTermHits = 0;
  for (const term of hints.norwegianTerms) {
    if (haystackMatchesLegalHintPhrase(hay, term) || haystackContainsVariant(hay, term)) {
      hintTermHits += 1;
    }
  }

  const conceptScore = scoreHaystackWithConcepts(
    hay,
    newsProfile.concepts,
    newsProfile.documentFrequencies,
    newsProfile.corpusSize,
  );

  let score = conceptScore.score;
  score += hintTitleBest * 5.5;
  score += hintTermHits * 2.2;

  const vehicleHint = hints.norwegianTerms.some(
    (t) => t.includes('kjøretøy') || t.includes('selvkjørende') || t.includes('typegodkjenning'),
  );
  const vehicleContext = ['kjøretøy', 'bil', 'selvkjørende', 'vegtrafikk', 'vegtrafikkloven'].some(
    (w) => haystackContainsVariant(hay, w),
  );
  if (vehicleHint && !vehicleContext && hintTitleBest < 0.45) {
    score *= 0.2;
  }

  const titleLower = row.title.toLowerCase();
  if (
    hintTitleBest >= 0.45 &&
    /^lov om /.test(titleLower) &&
    !titleLower.includes('endring') &&
    !titleLower.startsWith('lov om endringer')
  ) {
    score += 3;
  }
  if (titleLower.startsWith('delegering') || titleLower.includes('unntak fra')) {
    score *= 0.55;
  }
  const sickLeaveHint = hints.norwegianTerms.some((t) => t.includes('syke') || t.includes('sykelønn'));
  if (sickLeaveHint && haystackContainsVariant(hay, 'sykepenger')) {
    score += 2.5;
  }

  const hintDriven =
    hintTitleBest >= 0.42 ||
    (hintTermHits >= 1 && (!vehicleHint || vehicleContext || hintTitleBest >= 0.35));
  const queryDriven =
    conceptScore.matchedDistinctive >= 1 ||
    (conceptScore.matchedConcepts >= 2 && conceptScore.score >= 0.4);

  let keep =
    hintDriven ||
    queryDriven ||
    (meaningfulQueryTerms(searchQuery).length <= 1 && conceptScore.score >= 0.35);

  if (vehicleHint && !vehicleContext && conceptScore.matchedDistinctive < 1) {
    keep = hintDriven;
  }
  if (vehicleHint && /\bcontainer/i.test(row.title)) {
    score *= 0.05;
    keep = false;
  }

  return {
    score: keep ? score : 0,
    hintTitleBest,
    hintTermHits,
    queryConceptScore: conceptScore.score,
    matchedDistinctive: conceptScore.matchedDistinctive,
    keep,
  };
}

export function rankLovdataByRelevance<T extends { title: string; excerpt: string; paragraph: string }>(
  rows: T[],
  searchQuery: string,
  newsHits: SakssokSourceHit[],
  hints: LegalSearchHints,
  relevanceProfile: SakssokRelevanceProfile,
  _corpusVocabulary?: Set<string>,
): T[] {
  const scored = rows.map((row) => ({
    row,
    ...scoreLovdataRowRelevance(row, searchQuery, newsHits, hints, relevanceProfile),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.keep && s.score > 0.05).map((s) => s.row);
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