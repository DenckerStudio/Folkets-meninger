import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';
import { expandNorwegianToken, haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';

/** Terms that must not alone justify a match. */
export const GENERIC_SEARCH_TERMS = new Set([
  'godkjenning',
  'godkjenner',
  'godkjent',
  'godkjenne',
  'norge',
  'norsk',
  'norske',
  'norges',
  'regel',
  'regler',
  'regjeringen',
  'departement',
  'eu',
  'eøs',
  'eus',
  'kjøretøy',
  'bil',
  'sak',
  'saker',
  'nyheter',
  'sikkerhet',
  'forskrift',
  'lov',
  'forbud',
  'reklame',
  'fossil',
  'ansvar',
  'erstatningsansvar',
  'transport',
  'medlemskap',
  'harmonisering',
  'motorferdsel',
  'vegtransport',
  'til',
  'for',
  'med',
  'om',
  'fra',
  'etter',
  'uten',
  'kan',
  'skal',
  'har',
  'alle',
  'nye',
  'stor',
  'store',
]);

export type SearchConcept = {
  id: string;
  variants: string[];
  distinctive: boolean;
};

function conceptVariantsOverlap(a: string[], b: string[]): boolean {
  const left = new Set(a);
  return b.some((variant) => left.has(variant));
}

function mergeSearchConcepts(concepts: SearchConcept[]): SearchConcept[] {
  const merged: SearchConcept[] = [];
  for (const concept of concepts) {
    const existingIdx = merged.findIndex((m) => conceptVariantsOverlap(m.variants, concept.variants));
    if (existingIdx < 0) {
      merged.push({
        id: concept.id,
        variants: [...new Set(concept.variants)],
        distinctive: concept.distinctive,
      });
      continue;
    }
    const target = merged[existingIdx]!;
    target.variants = [...new Set([...target.variants, ...concept.variants])];
    if (concept.distinctive) {
      target.distinctive = true;
      if (concept.id.length <= target.id.length) target.id = concept.id;
    }
  }
  return merged;
}

export function buildSearchConcepts(
  query: string,
  extraTerms: string[] = [],
  corpusVocabulary?: Set<string>,
): SearchConcept[] {
  const raw = [...meaningfulQueryTerms(query), ...extraTerms.map((t) => t.toLowerCase())];
  const seen = new Set<string>();
  const concepts: SearchConcept[] = [];
  for (const token of raw) {
    const base = token.toLowerCase();
    if (base.length < 3 || seen.has(base)) continue;
    seen.add(base);
    let expanded = [...new Set(expandNorwegianToken(base, { corpusVocabulary }))];
    if (/kjørende$/i.test(base)) {
      const kjøring = base.replace(/kjørende$/i, 'kjøring');
      expanded.push(kjøring, `${kjøring}s`);
    }
    const variants = expanded.filter((v) => v === base || v.length >= 5);
    concepts.push({
      id: base,
      variants: variants.length > 0 ? variants : [base],
      distinctive: !GENERIC_SEARCH_TERMS.has(base),
    });
  }
  return mergeSearchConcepts(concepts);
}

export function conceptDocumentFrequencies(
  corpusHays: string[],
  concepts: SearchConcept[],
): Map<string, number> {
  const df = new Map<string, number>();
  for (const concept of concepts) {
    let count = 0;
    for (const hay of corpusHays) {
      if (concept.variants.some((v) => haystackContainsVariant(hay, v))) count += 1;
    }
    df.set(concept.id, count);
  }
  return df;
}

function idfWeight(documentFrequency: number, corpusSize: number): number {
  return Math.log((corpusSize + 1) / (documentFrequency + 1)) + 0.35;
}

export type RelevanceScoreResult = {
  score: number;
  matchedDistinctive: number;
  matchedConcepts: number;
};

/** Score haystack: each concept counts at most once, weighted by IDF; generics weigh less. */
export function scoreHaystackWithConcepts(
  haystack: string,
  concepts: SearchConcept[],
  documentFrequencies: Map<string, number>,
  corpusSize: number,
): RelevanceScoreResult {
  let score = 0;
  let matchedDistinctive = 0;
  let matchedConcepts = 0;
  for (const concept of concepts) {
    const hit = concept.variants.some((v) => haystackContainsVariant(haystack, v));
    if (!hit) continue;
    matchedConcepts += 1;
    const df = documentFrequencies.get(concept.id) ?? 0;
    const idf = idfWeight(df, corpusSize);
    const weight = concept.distinctive ? idf : idf * 0.25;
    score += weight;
    if (concept.distinctive) matchedDistinctive += 1;
  }
  return { score, matchedDistinctive, matchedConcepts };
}

/** Boost hits that cover more of the query; penalize single brand/topic when several are requested. */
export function finalizeNewsRelevanceScore(
  result: RelevanceScoreResult,
  concepts: SearchConcept[],
  subjectConceptIds: Set<string>,
): number {
  let score = result.score;
  if (score <= 0) return 0;

  const topicalCount = concepts.filter((c) => !GENERIC_SEARCH_TERMS.has(c.id)).length;
  const coverage = topicalCount > 0 ? result.matchedConcepts / topicalCount : 0;
  score *= 0.5 + 0.65 * coverage;

  const subjectDistinctive = concepts.filter((c) => c.distinctive && subjectConceptIds.has(c.id));
  if (subjectDistinctive.length >= 2 && result.matchedDistinctive === 1) {
    const matchedGenericTopic = result.matchedConcepts > result.matchedDistinctive;
    if (!matchedGenericTopic) {
      score *= 0.7;
    }
  }

  return score;
}

export function passesConceptRelevance(
  haystack: string,
  concepts: SearchConcept[],
  documentFrequencies: Map<string, number>,
  corpusSize: number,
  options: { subjectConceptIds?: Set<string> } = {},
): boolean {
  const subjectIds = options.subjectConceptIds;
  if (subjectIds && subjectIds.size > 0) {
    const subjectDistinctive = concepts.filter((c) => c.distinctive && subjectIds.has(c.id));
    if (subjectDistinctive.length > 0) {
      const subjectHit = subjectDistinctive.some((c) =>
        c.variants.some((v) => haystackContainsVariant(haystack, v)),
      );
      if (!subjectHit) return false;
    }
  }

  const subjectDistinctive = concepts.filter((c) => c.distinctive);
  if (subjectDistinctive.length === 0) {
    const { score } = scoreHaystackWithConcepts(haystack, concepts, documentFrequencies, corpusSize);
    return score >= 0.5;
  }
  const { score, matchedDistinctive } = scoreHaystackWithConcepts(
    haystack,
    concepts,
    documentFrequencies,
    corpusSize,
  );
  if (matchedDistinctive < 1) return false;
  return score >= 0.55;
}