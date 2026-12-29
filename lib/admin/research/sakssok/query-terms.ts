import {
  buildSearchConcepts,
  conceptDocumentFrequencies,
  finalizeNewsRelevanceScore,
  passesConceptRelevance,
  scoreHaystackWithConcepts,
  type SearchConcept,
} from '@/lib/admin/research/sakssok/relevance-scoring';
import {
  buildSubjectMatterProfile,
  type SubjectMatterProfile,
} from '@/lib/admin/research/sakssok/subject-matter';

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
  'mot',
]);

export type SakssokRelevanceProfile = {
  query: string;
  corpusHays: string[];
  concepts: SearchConcept[];
  documentFrequencies: Map<string, number>;
  corpusSize: number;
  subjectConceptIds: Set<string>;
  subjectMatter: SubjectMatterProfile;
};

export function createRelevanceProfile(input: {
  corpusHays: string[];
  query: string;
  extraTerms?: string[];
  corpusVocabulary?: Set<string>;
}): SakssokRelevanceProfile {
  const extraTerms = input.extraTerms ?? [];
  const concepts = buildSearchConcepts(input.query, extraTerms, input.corpusVocabulary);
  const documentFrequencies = conceptDocumentFrequencies(input.corpusHays, concepts);
  const corpusSize = Math.max(input.corpusHays.length, 1);
  const subjectConceptIds = new Set(
    buildSearchConcepts(input.query, [], input.corpusVocabulary)
      .filter((c) => c.distinctive)
      .map((c) => c.id),
  );
  return {
    query: input.query,
    corpusHays: input.corpusHays,
    concepts,
    documentFrequencies,
    corpusSize,
    subjectConceptIds,
    subjectMatter: buildSubjectMatterProfile(
      input.query,
      input.corpusHays,
      input.corpusVocabulary ?? new Set(),
    ),
  };
}

export function meaningfulQueryTerms(query: string): string[] {
  return query
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

export function textRelevanceScore(haystack: string, profile: SakssokRelevanceProfile): number {
  const raw = scoreHaystackWithConcepts(
    haystack,
    profile.concepts,
    profile.documentFrequencies,
    profile.corpusSize,
  );
  return finalizeNewsRelevanceScore(raw, profile.concepts, profile.subjectConceptIds);
}

export function passesAuthorityRelevance(haystack: string, profile: SakssokRelevanceProfile): boolean {
  if (
    !passesConceptRelevance(
      haystack,
      profile.concepts,
      profile.documentFrequencies,
      profile.corpusSize,
      { subjectConceptIds: profile.subjectConceptIds },
    )
  ) {
    return false;
  }
  const raw = scoreHaystackWithConcepts(
    haystack,
    profile.concepts,
    profile.documentFrequencies,
    profile.corpusSize,
  );
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  if (subjectDistinctive.length >= 2 && raw.matchedDistinctive < 2) {
    return false;
  }
  if (subjectDistinctive.length === 1 && raw.matchedDistinctive < 1) {
    return false;
  }
  return finalizeNewsRelevanceScore(raw, profile.concepts, profile.subjectConceptIds) >= 0.68;
}

export function passesRelevanceThreshold(
  haystack: string,
  profile: SakssokRelevanceProfile,
): boolean {
  return passesConceptRelevance(
    haystack,
    profile.concepts,
    profile.documentFrequencies,
    profile.corpusSize,
    { subjectConceptIds: profile.subjectConceptIds },
  );
}

/** @deprecated Bruk createRelevanceProfile på jobbkontekst. */
export function setSakssokRelevanceCorpus(): void {
  /* fjernet global tilstand */
}

/** @deprecated Bruk createRelevanceProfile på jobbkontekst. */
export function clearSakssokRelevanceCorpus(): void {
  /* fjernet global tilstand */
}