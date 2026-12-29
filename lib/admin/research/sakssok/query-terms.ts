import {
  buildSearchConcepts,
  conceptDocumentFrequencies,
  passesConceptRelevance,
  scoreHaystackWithConcepts,
  type SearchConcept,
} from '@/lib/admin/research/sakssok/relevance-scoring';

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

let activeCorpusHays: string[] = [];
let activeConcepts: SearchConcept[] | null = null;
let activeDocFreq: Map<string, number> | null = null;
let activeSubjectConceptIds: Set<string> = new Set();

export function setSakssokRelevanceCorpus(hays: string[], query: string, extraTerms: string[] = []): void {
  activeCorpusHays = hays;
  activeConcepts = buildSearchConcepts(query, extraTerms);
  activeDocFreq = conceptDocumentFrequencies(activeCorpusHays, activeConcepts);
  activeSubjectConceptIds = new Set(
    buildSearchConcepts(query, [])
      .filter((c) => c.distinctive)
      .map((c) => c.id),
  );
}

export function clearSakssokRelevanceCorpus(): void {
  activeCorpusHays = [];
  activeConcepts = null;
  activeDocFreq = null;
  activeSubjectConceptIds = new Set();
}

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
  const concepts = activeConcepts ?? buildSearchConcepts(query, extraTerms);
  const docFreq =
    activeDocFreq ??
    conceptDocumentFrequencies(activeCorpusHays.length ? activeCorpusHays : [haystack], concepts);
  const corpusSize = Math.max(activeCorpusHays.length, 1);
  return scoreHaystackWithConcepts(haystack, concepts, docFreq, corpusSize).score;
}

export function passesRelevanceThreshold(
  haystack: string,
  query: string,
  extraTerms: string[] = [],
): boolean {
  const concepts = activeConcepts ?? buildSearchConcepts(query, extraTerms);
  const docFreq =
    activeDocFreq ??
    conceptDocumentFrequencies(activeCorpusHays.length ? activeCorpusHays : [haystack], concepts);
  const corpusSize = Math.max(activeCorpusHays.length, 1);
  const subjectIds =
    activeSubjectConceptIds.size > 0
      ? activeSubjectConceptIds
      : new Set(buildSearchConcepts(query, []).filter((c) => c.distinctive).map((c) => c.id));
  return passesConceptRelevance(haystack, concepts, docFreq, corpusSize, {
    subjectConceptIds: subjectIds,
  });
}