import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import { escapeRegExp, expandNorwegianToken, haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

/** Støynøkler som aldri alene gjør et treff relevant (uavhengig av emne). */
export const STRUCTURAL_BROAD_TOKENS = new Set([
  'eu',
  'eus',
  'norge',
  'norsk',
  'norske',
  'norges',
  'mot',
  'med',
]);

const DEFAULT_CORPUS_BROAD_RATIO = 0.11;

export function corpusBroadTokens(
  corpusHays: string[],
  queryTokens: string[],
  minDocFreqRatio = DEFAULT_CORPUS_BROAD_RATIO,
): Set<string> {
  const broad = new Set<string>();
  const corpusSize = Math.max(corpusHays.length, 1);
  for (const token of queryTokens) {
    if (token.length < 4) continue;
    let docs = 0;
    for (const hay of corpusHays) {
      if (haystackIncludesFlexible(hay, token)) docs += 1;
    }
    if (docs / corpusSize >= minDocFreqRatio) broad.add(token);
  }
  return broad;
}

function isBroadToken(
  token: string,
  corpusBroad: Set<string>,
): boolean {
  return STRUCTURAL_BROAD_TOKENS.has(token) || corpusBroad.has(token);
}

export type SubjectMatterProfile = {
  problemStatement: string;
  primaryTokens: string[];
  matchVariants: string[][];
  corpusBroadTokens: Set<string>;
};

export function buildSubjectMatterProfile(
  problemStatement: string,
  corpusHays: string[] = [],
): SubjectMatterProfile {
  const tokens = meaningfulQueryTerms(problemStatement);
  const corpusBroad = corpusBroadTokens(corpusHays, tokens);
  const primaryTokens = tokens.filter(
    (t) => !isBroadToken(t, corpusBroad) && !GENERIC_SEARCH_TERMS.has(t),
  );

  const seeds =
    primaryTokens.length > 0
      ? [...new Set([...primaryTokens, ...tokens.filter((t) => t.length >= 8)])]
      : tokens.filter((t) => t.length >= 6);

  const matchVariants: string[][] = [];
  for (const token of seeds) {
    const variants = [
      ...new Set([
        token,
        ...expandNorwegianToken(token),
        ...(token.endsWith('kjørende')
          ? [
              token.replace(/kjørende$/i, 'kjøring'),
              token.replace(/kjørende$/i, 'kjørings'),
            ]
          : []),
      ]),
    ].filter((v) => v.length >= 3);
    if (variants.length > 0) matchVariants.push(variants);
  }

  return {
    problemStatement,
    primaryTokens: seeds,
    matchVariants,
    corpusBroadTokens: corpusBroad,
  };
}

export function isBroadSubjectToken(token: string, subject: SubjectMatterProfile): boolean {
  return isBroadToken(token, subject.corpusBroadTokens);
}

export function haystackIncludesFlexible(haystack: string, token: string): boolean {
  const h = haystack.toLowerCase();
  const t = token.toLowerCase();
  if (!t) return false;
  if (haystackContainsVariant(haystack, t)) return true;
  if (t.length >= 5 && h.includes(t)) return true;
  if (t.length >= 4) {
    const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(t)}`, 'iu');
    return re.test(h);
  }
  return false;
}

/** Sammensatte problemord (f.eks. fossilreklame) matcher også omskrivinger der delledd finnes. */
export function compoundParaphraseMatch(haystack: string, token: string): boolean {
  if (haystackIncludesFlexible(haystack, token)) return true;
  if (token.length < 9) return false;
  for (let i = 4; i <= token.length - 4; i++) {
    const a = token.slice(0, i);
    const b = token.slice(i);
    if (
      haystackIncludesFlexible(haystack, a) &&
      haystackIncludesFlexible(haystack, b)
    ) {
      return true;
    }
  }
  return false;
}

function tokenMatches(haystack: string, token: string): boolean {
  if (token.length >= 9) return compoundParaphraseMatch(haystack, token);
  return haystackIncludesFlexible(haystack, token);
}

/**
 * Krever at problemet faktisk gjenkjennes — ikke bare «biler» eller «Tesla».
 */
export function haystackMatchesSubjectMatter(
  haystack: string,
  subject: SubjectMatterProfile,
): boolean {
  const hay = haystack.trim();
  if (!hay) return false;

  const specificTokens = subject.primaryTokens.filter((t) => !isBroadSubjectToken(t, subject));
  const specificHits = specificTokens.filter((t) => tokenMatches(hay, t));

  if (specificTokens.length > 0 && specificHits.length === 0) {
    for (const variants of subject.matchVariants) {
      const specificVariants = variants.filter(
        (v) => !isBroadSubjectToken(v, subject) && v.length >= 4,
      );
      if (specificVariants.some((v) => tokenMatches(hay, v))) {
        specificHits.push(specificVariants[0]!);
        break;
      }
    }
  }

  if (specificTokens.length === 0) {
    const broadHits = subject.primaryTokens.filter((t) => tokenMatches(hay, t));
    return broadHits.length >= 2;
  }

  if (specificHits.length === 0) return false;

  const broadOnly = subject.primaryTokens.filter((t) => isBroadSubjectToken(t, subject));
  if (broadOnly.length > 0 && specificTokens.length > 0) {
    const broadHit = broadOnly.some((t) => haystackIncludesFlexible(hay, t));
    if (broadHit && specificHits.length === 0) return false;
  }

  const anchorTokens = subject.primaryTokens
    .filter((t) => !isBroadSubjectToken(t, subject) && t.length >= 7)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
  if (anchorTokens.length > 0) {
    const anchorHit = anchorTokens.some((t) => tokenMatches(hay, t));
    if (!anchorHit) return false;
  }

  return true;
}

export function haystackMatchesEnglishTerms(haystack: string, englishTerms: string[]): boolean {
  if (englishTerms.length === 0) return false;
  const h = haystack.toLowerCase().replace(/-/g, ' ');
  let hits = 0;
  for (const term of englishTerms) {
    const t = term.trim().toLowerCase().replace(/-/g, ' ');
    if (t.length < 3) continue;
    if (h.includes(t)) hits += 1;
  }
  if (englishTerms.length === 1) return hits >= 1;
  if (hits >= 2) return true;
  for (const term of englishTerms) {
    const t = term.trim().toLowerCase().replace(/-/g, ' ');
    if (t.length >= 10 && h.includes(t)) return true;
  }
  return hits >= 1 && englishTerms.some((term) => term.trim().split(/\s+/).length >= 2);
}