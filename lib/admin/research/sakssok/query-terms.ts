import {
  expandedSearchTerms,
  haystackMatchesExpandedTerms,
} from '@/lib/admin/research/sakssok/norwegian-query';

const STOPWORDS = new Set([
  'og',
  'i',
  'på',
  'av',
  'for',
  'med',
  'om',
  'en',
  'et',
  'ei',
  'det',
  'den',
  'de',
  'som',
  'er',
  'å',
  'til',
  'fra',
  'ved',
  'eller',
  'ikke',
  'kan',
  'skal',
  'har',
  'var',
  'være',
  'blir',
  'regjeringen',
  'departement',
  'lov',
  'forskrift',
  'direktiv',
  'forordning',
  'argumenter',
  'kritikk',
  'støtte',
  'eu',
  'eøs',
]);

export function meaningfulQueryTerms(query: string): string[] {
  return query
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

export function textRelevanceScore(
  haystack: string,
  query: string,
  extraTerms: string[] = [],
): number {
  const terms = expandedSearchTerms(query, extraTerms);
  const baseTerms = meaningfulQueryTerms(query);
  if (terms.length === 0) return 0;
  const matched = haystackMatchesExpandedTerms(haystack, terms);
  if (matched === 0) return 0;
  const weight = Math.max(baseTerms.length, 1);
  const coverage = matched / Math.max(terms.length * 0.35, weight);
  const densityBonus = Math.min(0.25, (matched / Math.max(haystack.length / 400, 1)) * 0.06);
  return Math.min(1.05, coverage + densityBonus);
}

export function passesRelevanceThreshold(
  haystack: string,
  query: string,
  extraTerms: string[] = [],
): boolean {
  const terms = meaningfulQueryTerms(query);
  if (terms.length === 0) return true;
  const score = textRelevanceScore(haystack, query, extraTerms);
  if (terms.length === 1) return score >= 0.32;
  return score >= 0.38;
}