import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import {
  escapeRegExp,
  expandNorwegianToken,
  haystackContainsVariant,
} from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

/** Støynøkler som aldri alene gjør et treff relevant. */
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

const MIN_CORPUS_FOR_FREQ_BROAD = 20;
const CORPUS_BROAD_DOC_RATIO = 0.12;
const MIN_CORPUS_BROAD_DOCS = 4;

/** Høy frekvens i korpuset (ikke i query-settet) — krever nok dokumenter. */
export function corpusBroadTokens(corpusHays: string[]): Set<string> {
  const broad = new Set<string>();
  const corpusSize = corpusHays.length;
  if (corpusSize < MIN_CORPUS_FOR_FREQ_BROAD) return broad;

  const docFreq = new Map<string, number>();
  for (const hay of corpusHays) {
    const seen = new Set<string>();
    for (const token of hay
      .toLowerCase()
      .normalize('NFKC')
      .split(/[^a-zæøå]+/i)) {
      const t = token.trim();
      if (t.length >= 4) seen.add(t);
    }
    for (const t of seen) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  }
  for (const [token, docs] of docFreq) {
    if (docs >= MIN_CORPUS_BROAD_DOCS && docs / corpusSize >= CORPUS_BROAD_DOC_RATIO) {
      broad.add(token);
    }
  }
  return broad;
}

export type SubjectMatterProfile = {
  problemStatement: string;
  primaryTokens: string[];
  matchVariants: string[][];
  corpusBroadTokens: Set<string>;
  corpusVocabulary: Set<string>;
};

function tokenDistinctiveness(token: string, corpusBroad: Set<string>): number {
  if (STRUCTURAL_BROAD_TOKENS.has(token)) return 0.15;
  if (corpusBroad.has(token)) return 0.35;
  if (GENERIC_SEARCH_TERMS.has(token)) return 0.25;
  return Math.min(1.4, 0.45 + token.length * 0.07);
}

export function buildSubjectMatterProfile(
  problemStatement: string,
  corpusHays: string[] = [],
  corpusVocabulary: Set<string> = new Set(),
): SubjectMatterProfile {
  const tokens = meaningfulQueryTerms(problemStatement);
  const corpusBroad = corpusBroadTokens(corpusHays);
  const primaryTokens = [...new Set(tokens)];

  const matchVariants: string[][] = [];
  for (const token of primaryTokens) {
    const variants = [
      ...new Set([
        token,
        ...expandNorwegianToken(token, { corpusVocabulary }),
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
    primaryTokens,
    matchVariants,
    corpusBroadTokens: corpusBroad,
    corpusVocabulary,
  };
}

export function isBroadSubjectToken(token: string, subject: SubjectMatterProfile): boolean {
  return (
    STRUCTURAL_BROAD_TOKENS.has(token) ||
    subject.corpusBroadTokens.has(token) ||
    GENERIC_SEARCH_TERMS.has(token)
  );
}

export function haystackIncludesToken(haystack: string, token: string): boolean {
  return haystackContainsVariant(haystack, token);
}

/** Sammensatte problemord matcher omskrivinger der begge delledd finnes ved ordgrense. */
export function compoundParaphraseMatch(haystack: string, token: string): boolean {
  if (haystackIncludesToken(haystack, token)) return true;
  if (token.length < 9) return false;
  for (let i = 4; i <= token.length - 4; i++) {
    const a = token.slice(0, i);
    const b = token.slice(i);
    if (haystackIncludesToken(haystack, a) && haystackIncludesToken(haystack, b)) {
      return true;
    }
  }
  return false;
}

function tokenMatches(haystack: string, token: string, subject: SubjectMatterProfile): boolean {
  const variants = [
    token,
    ...expandNorwegianToken(token, { corpusVocabulary: subject.corpusVocabulary }),
  ];
  for (const v of variants) {
    if (v.length >= 9 && compoundParaphraseMatch(haystack, v)) return true;
    if (haystackIncludesToken(haystack, v)) return true;
  }
  for (const group of subject.matchVariants) {
    if (!group.includes(token)) continue;
    if (group.some((v) => haystackIncludesToken(haystack, v) || compoundParaphraseMatch(haystack, v))) {
      return true;
    }
  }
  return false;
}

/** Vektet emnescore: distinkte ord teller mer; krever tilstrekkelig vektet treff. */
export function subjectMatterMatchScore(
  haystack: string,
  subject: SubjectMatterProfile,
): number {
  const hay = haystack.trim();
  if (!hay || subject.primaryTokens.length === 0) return 0;
  let total = 0;
  let matched = 0;
  for (const token of subject.primaryTokens) {
    const w = tokenDistinctiveness(token, subject.corpusBroadTokens);
    total += w;
    if (tokenMatches(hay, token, subject)) matched += w;
  }
  if (total <= 0) return 0;
  return matched / total;
}

/** Svakere emnefilter for kandidater til lokal AI (compounds/plurals). */
export function haystackMatchesSubjectMatterRelaxed(
  haystack: string,
  subject: SubjectMatterProfile,
): boolean {
  const ratio = subjectMatterMatchScore(haystack, subject);
  if (ratio >= 0.3) return true;
  for (const token of subject.primaryTokens) {
    if (token.length < 6) continue;
    if (compoundParaphraseMatch(haystack, token)) return true;
    const stem = token.replace(/er$/i, '').replace(/ene$/i, '');
    if (stem.length >= 5 && haystackIncludesToken(haystack, stem)) return true;
  }
  return false;
}

export function haystackMatchesSubjectMatter(
  haystack: string,
  subject: SubjectMatterProfile,
): boolean {
  const ratio = subjectMatterMatchScore(haystack, subject);
  if (ratio < 0.38) return false;

  let distinctiveMatched = 0;
  for (const token of subject.primaryTokens) {
    if (tokenDistinctiveness(token, subject.corpusBroadTokens) < 0.45) continue;
    if (tokenMatches(haystack, token, subject)) distinctiveMatched += 1;
  }
  const distinctiveTokens = subject.primaryTokens.filter(
    (t) => tokenDistinctiveness(t, subject.corpusBroadTokens) >= 0.45,
  );
  const distinctiveHits = distinctiveTokens.filter((t) => tokenMatches(haystack, t, subject));

  if (distinctiveTokens.length >= 2 && distinctiveHits.length < 2 && ratio < 0.55) {
    return false;
  }
  if (distinctiveMatched === 0 && distinctiveTokens.length > 0) return false;
  if (distinctiveTokens.length === 0) {
    return subject.primaryTokens.filter((t) => tokenMatches(haystack, t, subject)).length >= 2;
  }
  return true;
}

const ENGLISH_EUR_STOP = new Set([
  'type',
  'approval',
  'the',
  'for',
  'and',
  'of',
  'on',
  'in',
  'to',
  'act',
  'acts',
  'eu',
  'regulation',
  'regulations',
  'implementing',
  'commission',
  'european',
  'union',
  'paragraph',
  'article',
  'annex',
  'procedure',
  'procedures',
  'uniform',
  'rules',
  'laying',
  'down',
  'application',
  'motor',
  'vehicle',
  'vehicles',
]);

function englishLemmaVariants(word: string): string[] {
  const w = word.toLowerCase();
  const out = new Set<string>([w]);
  if (w.length >= 5 && w.endsWith('ies') && w.length > 5) {
    out.add(`${w.slice(0, -3)}y`);
  }
  if (w.length >= 6 && w.endsWith('s') && !w.endsWith('ss')) {
    out.add(w.slice(0, -1));
  }
  if (w.length >= 6 && w.endsWith('es') && !w.endsWith('ses')) {
    out.add(w.slice(0, -2));
  }
  return [...out];
}

function englishWordBoundary(haystack: string, word: string): boolean {
  const w = word.toLowerCase().replace(/-/g, ' ');
  const hayNorm = haystack.toLowerCase().replace(/-/g, ' ');
  if (w.includes(' ')) {
    return hayNorm.includes(w);
  }
  for (const variant of englishLemmaVariants(w)) {
    const re = new RegExp(`(?:^|[^a-z])${escapeRegExp(variant)}(?:[^a-z]|$)`, 'i');
    if (re.test(hayNorm)) return true;
  }
  return false;
}

export function distinctiveEnglishQueryWords(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !ENGLISH_EUR_STOP.has(w));
}

/** EUR-Lex: krever at distinkte ord fra samme engelske spørring treffer sammen. */
export function haystackMatchesEurLexEnglishQuery(haystack: string, query: string): boolean {
  const dist = distinctiveEnglishQueryWords(query);
  if (dist.length >= 2) {
    return dist.every((w) => englishWordBoundary(haystack, w));
  }
  if (dist.length === 1 && dist[0]!.length >= 9) {
    return englishWordBoundary(haystack, dist[0]!);
  }
  const phrase = query.trim().toLowerCase().replace(/-/g, ' ');
  if (phrase.length >= 12 && englishWordBoundary(haystack, phrase)) return true;
  return false;
}

export function haystackMatchesAnyEurLexEnglishQuery(
  haystack: string,
  queries: string[],
): boolean {
  return queries.some((q) => q.trim() && haystackMatchesEurLexEnglishQuery(haystack, q));
}

/** @deprecated Bruk haystackMatchesAnyEurLexEnglishQuery. */
export function haystackMatchesEnglishTerms(haystack: string, englishTerms: string[]): boolean {
  const synthetic = englishTerms
    .filter((t) => t.includes(' '))
    .join(' ')
    .trim();
  const queries = synthetic ? [synthetic, ...englishTerms] : englishTerms;
  return haystackMatchesAnyEurLexEnglishQuery(haystack, queries);
}