import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import { escapeRegExp, expandNorwegianToken, haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

/** Alene ikke nok til å anse et treff som relevant for problemstillingen. */
export const BROAD_SUBJECT_TOKENS = new Set([
  'bil',
  'biler',
  'kjøretøy',
  'tesla',
  'eu',
  'eus',
  'norge',
  'norsk',
  'norske',
  'norges',
  'kjøring',
  'transport',
  'energi',
  'reklame',
  'fossil',
  'forbud',
  'mot',
  'med',
  'motstand',
  'kritikk',
]);

export type SubjectMatterProfile = {
  problemStatement: string;
  primaryTokens: string[];
  matchVariants: string[][];
};

export function buildSubjectMatterProfile(problemStatement: string): SubjectMatterProfile {
  const tokens = meaningfulQueryTerms(problemStatement);
  const primaryTokens = tokens.filter(
    (t) => !BROAD_SUBJECT_TOKENS.has(t) && !GENERIC_SEARCH_TERMS.has(t),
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
  };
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

  const specificTokens = subject.primaryTokens.filter((t) => !BROAD_SUBJECT_TOKENS.has(t));
  const specificHits = specificTokens.filter((t) => tokenMatches(hay, t));

  if (specificTokens.length > 0 && specificHits.length === 0) {
    for (const variants of subject.matchVariants) {
      const specificVariants = variants.filter(
        (v) => !BROAD_SUBJECT_TOKENS.has(v) && v.length >= 4,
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

  const broadOnly = subject.primaryTokens.filter((t) => BROAD_SUBJECT_TOKENS.has(t));
  if (broadOnly.length > 0 && specificTokens.length > 0) {
    const broadHit = broadOnly.some((t) => haystackIncludesFlexible(hay, t));
    if (broadHit && specificHits.length === 0) return false;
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