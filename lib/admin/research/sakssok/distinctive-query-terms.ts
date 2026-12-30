import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import { STRUCTURAL_BROAD_TOKENS } from '@/lib/admin/research/sakssok/subject-matter';

/** Ord som gir for mange treff i skriftlig-spørsmål DB-fallback. */
export const SPORSMAL_DB_BROAD_TERMS = new Set([
  ...STRUCTURAL_BROAD_TOKENS,
  ...GENERIC_SEARCH_TERMS,
  'stortinget',
  'stortingets',
  'lovverk',
  'lovforslag',
  'skriftlig',
  'spørsmål',
  'sporsmal',
  'dokument',
  'representant',
  'minister',
  'departementet',
  'komite',
  'komiteen',
  'innstilling',
  'regjering',
  'regjeringens',
  'svar',
  'henvendelse',
]);

export function isBroadSearchToken(token: string): boolean {
  const t = token.trim().toLowerCase();
  if (t.length < 3) return true;
  return SPORSMAL_DB_BROAD_TERMS.has(t);
}

export function distinctiveSearchTerms(terms: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of terms) {
    const t = raw.trim().toLowerCase();
    if (!t || seen.has(t) || isBroadSearchToken(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

export function countDistinctiveTermHits(
  haystack: string,
  distinctiveTerms: string[],
): { matched: number; weightedScore: number } {
  const hay = haystack.toLowerCase();
  let matched = 0;
  let weightedScore = 0;
  for (const term of distinctiveTerms) {
    if (!hay.includes(term)) continue;
    matched += 1;
    weightedScore += Math.min(3, 1 + term.length * 0.08);
  }
  return { matched, weightedScore };
}

export function passesDistinctiveTermMatch(
  haystack: string,
  distinctiveTerms: string[],
): boolean {
  if (distinctiveTerms.length === 0) return false;
  const { matched, weightedScore } = countDistinctiveTermHits(haystack, distinctiveTerms);
  if (matched === 0) return false;
  if (distinctiveTerms.length >= 2) {
    return matched >= 2 || weightedScore >= 2.4;
  }
  return weightedScore >= 1;
}