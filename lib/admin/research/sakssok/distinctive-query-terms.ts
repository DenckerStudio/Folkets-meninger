import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import {
  corpusBroadTokens,
  STRUCTURAL_BROAD_TOKENS,
} from '@/lib/admin/research/sakssok/subject-matter';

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

/** Ord som ofte matcher tusenvis av saker/innstillinger uten emnebinding. */
export const SAK_LISTING_LOW_SIGNAL_TERMS = new Set([
  'forbud',
  'forby',
  'forbyr',
  'regulering',
  'regulere',
  'regulerer',
  'endring',
  'endringer',
  'endringar',
  'innføre',
  'innfore',
  'innføring',
  'forslag',
  'forslaget',
  'vedtak',
  'merknader',
  'merknad',
  'jakt',
  'jakta',
  'jakt på',
  'lovendring',
  'lovforslag',
]);

export function isSakListingLowSignalTerm(token: string): boolean {
  const t = token.trim().toLowerCase();
  if (!t) return true;
  if (isBroadSearchToken(t)) return true;
  if (SAK_LISTING_LOW_SIGNAL_TERMS.has(t)) return true;
  if (t.length <= 4 && SAK_LISTING_LOW_SIGNAL_TERMS.has(t)) return true;
  return false;
}

/** Filtrer søkenåler for sak-rangering — ekskluder generiske og korpus-«brede» ord. */
export function filterSakScoringNeedles(needles: string[], corpusHays: string[] = []): string[] {
  const corpusBroad = corpusBroadTokens(corpusHays);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of needles) {
    const t = raw.trim().toLowerCase();
    if (!t || seen.has(t) || isSakListingLowSignalTerm(t) || corpusBroad.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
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