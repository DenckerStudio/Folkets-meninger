import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { stortingetPublicationHasSubstance } from '@/lib/admin/research/sakssok/source-fulltext';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import { escapeRegExp, haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import { sakssokLog } from '@/lib/admin/research/sakssok/run-log';
import { scoreHaystackWithConcepts } from '@/lib/admin/research/sakssok/relevance-scoring';
import {
  buildSubjectMatterProfile,
  compoundParaphraseMatch,
  haystackMatchesAnyEurLexEnglishQuery,
  haystackMatchesSubjectMatter,
  haystackMatchesSubjectMatterRelaxed,
  isBroadSubjectToken,
  subjectMatterMatchScore,
} from '@/lib/admin/research/sakssok/subject-matter';

export function bodyTextForRelevance(hit: SakssokSourceHit): string {
  return (hit.bodyTextFull ?? hit.bodyText ?? hit.snippet).trim();
}

export function haystackForHit(hit: SakssokSourceHit): string {
  return `${hit.title}\n${bodyTextForRelevance(hit)}\n${hit.outlet ?? ''}`.trim();
}

function subjectForProfile(profile: SakssokRelevanceProfile) {
  return profile.subjectMatter ?? buildSubjectMatterProfile(profile.query);
}

/** Deterministisk forfilter før ev. lokal AI — emnetreff er hovedkravet. */
export function passesDossierSectionRelevance(
  haystack: string,
  profile: SakssokRelevanceProfile,
): boolean {
  return haystackMatchesSubjectMatter(haystack, subjectForProfile(profile));
}

const STORTINGET_SUBSTANTIVE_PUBLICATION_RE =
  /\/(?:Innstillinger|Representantforslag|Grunnlovsforslag)\//i;

export function isStortingetCatalogStyleTitle(title: string): boolean {
  const t = title.trim();
  return /^Innst\.\s*\d+/i.test(t) || /^Dokument\s*8\b/i.test(t) || /^Dok\s*8\b/i.test(t);
}

export function isStortingetSubstantivePublicationUrl(url: string): boolean {
  return (
    STORTINGET_SUBSTANTIVE_PUBLICATION_RE.test(url) ||
    /\/inns-\d/i.test(url) ||
    /\/dok8-\d/i.test(url)
  );
}

function countTokenOccurrencesInHaystack(haystack: string, token: string): number {
  const variant = token.toLowerCase();
  if (variant.length < 3) return 0;
  const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(variant)}(?:[^a-zæøå]|$)`, 'gi');
  return haystack.match(re)?.length ?? 0;
}

/** Sammensatte søkeord kan omtales med stammen i fulltekst (f.eks. «ulv» i innstilling om ulvejakt). */
function distinctiveCompoundPrefixOccurrences(haystack: string, token: string): number {
  if (token.length < 6) return 0;
  let best = 0;
  for (let prefixLen = Math.min(5, token.length - 2); prefixLen >= 3; prefixLen -= 1) {
    const prefix = token.slice(0, prefixLen).toLowerCase();
    if (prefix.length < 3) continue;
    const count = countTokenOccurrencesInHaystack(haystack, prefix);
    if (count > best) best = count;
  }
  return best;
}

/** Etter fulltekst: hold dokumenter der emnet faktisk diskuteres (tetthet av distinkte query-ord). */
export function passesStortingetFetchedBodyRelevance(
  body: string,
  profile: SakssokRelevanceProfile,
): boolean {
  const text = body.trim();
  if (text.length < 280) return false;

  const subject = subjectForProfile(profile);
  if (haystackMatchesSubjectMatterRelaxed(text, subject)) return true;
  if (subjectMatterMatchScore(text, subject) >= 0.16) return true;

  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  let occurrenceWeight = 0;
  let matchedDistinctiveConcepts = 0;
  for (const concept of subjectDistinctive) {
    let conceptMatched = false;
    for (const variant of concept.variants) {
      if (variant.length < 3) continue;
      if (!haystackContainsVariant(text, variant)) continue;
      conceptMatched = true;
      occurrenceWeight += Math.min(5, countTokenOccurrencesInHaystack(text, variant));
    }
    if (conceptMatched) matchedDistinctiveConcepts += 1;
  }

  for (const token of subject.primaryTokens) {
    if (isBroadSubjectToken(token, subject)) continue;
    if (profile.subjectConceptIds.size > 0 && !profile.subjectConceptIds.has(token)) continue;
    const prefixHits = distinctiveCompoundPrefixOccurrences(text, token);
    if (prefixHits >= 2) {
      occurrenceWeight += Math.min(6, prefixHits);
      matchedDistinctiveConcepts += 1;
      continue;
    }
    if (token.length < 7) continue;
    if (!compoundParaphraseMatch(text, token)) continue;
    occurrenceWeight += Math.min(4, countTokenOccurrencesInHaystack(text, token));
    matchedDistinctiveConcepts += 1;
  }

  if (subjectDistinctive.length >= 2) {
    if (matchedDistinctiveConcepts >= 2) return true;
    if (matchedDistinctiveConcepts >= 1 && occurrenceWeight >= 4) return true;
  } else if (matchedDistinctiveConcepts >= 1 && occurrenceWeight >= 2) {
    return true;
  }

  const conceptScore = scoreHaystackWithConcepts(
    text,
    profile.concepts,
    profile.documentFrequencies,
    profile.corpusSize,
  );
  return conceptScore.matchedDistinctive >= 1 && conceptScore.score >= 0.42;
}

/** Storting: emne kan stå i snippet/fulltekst — ikke bare korttittel som «Innst. 120 S». */
export function passesStortingetDossierRelevance(
  hit: SakssokSourceHit,
  profile: SakssokRelevanceProfile,
): boolean {
  const subject = subjectForProfile(profile);
  const hay = haystackForHit(hit);
  if (haystackMatchesSubjectMatter(hay, subject)) return true;
  if (haystackMatchesSubjectMatterRelaxed(hay, subject)) return true;
  const body = bodyTextForRelevance(hit);
  if (body.length >= 80 && haystackMatchesSubjectMatterRelaxed(body, subject)) return true;
  if (passesStortingetFetchedBodyRelevance(body, profile)) return true;
  return false;
}

/** Stortinget-publikasjon (inkl. stortinget.no-URL lagret som web). */
export function isStortingetPublicationHit(hit: SakssokSourceHit): boolean {
  if (hit.sourceType === 'stortinget') return true;
  if (/stortinget\.no/i.test(hit.domain) && isStortingetSubstantivePublicationUrl(hit.url)) {
    return true;
  }
  return false;
}

/** Korttittel uten emne i forhåndsvisning — hent fulltekst før relevansvurdering. */
export function stortingetPublicationNeedsDeferredRelevance(hit: SakssokSourceHit): boolean {
  if (!isStortingetPublicationHit(hit)) return false;
  const body = bodyTextForRelevance(hit);
  if (body.length >= 200 && stortingetPublicationHasSubstance(body)) {
    return false;
  }
  return isStortingetCatalogStyleTitle(hit.title) || isStortingetSubstantivePublicationUrl(hit.url);
}

export function filterStortingetPublicationsAfterEnrich(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  return filterStortingetPublicationsAfterEnrichWithLog(hits, profile, { logDrops: false });
}

export function filterStortingetPublicationsAfterEnrichWithLog(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: { logDrops?: boolean } = {},
): SakssokSourceHit[] {
  const logDrops = options.logDrops !== false;
  const kept: SakssokSourceHit[] = [];
  for (const hit of hits) {
    if (!isStortingetPublicationHit(hit)) {
      kept.push(hit);
      continue;
    }
    if (passesStortingetDossierRelevance(hit, profile)) {
      kept.push(hit);
      continue;
    }
    if (logDrops) {
      sakssokLog('stortinget_publication_dropped', {
        reason: 'post_enrich_relevance',
        url: hit.url,
        title: hit.title.slice(0, 120),
        body_chars: bodyTextForRelevance(hit).length,
      });
    }
  }
  return kept;
}

export function passesLovdataDossierRelevance(
  hit: SakssokSourceHit,
  profile: SakssokRelevanceProfile,
): boolean {
  const hay = `${hit.title}\n${hit.bodyText ?? hit.snippet}`;
  const subject = subjectForProfile(profile);
  if (!haystackMatchesSubjectMatter(hay, subject)) {
    if (/\(eøs-referanser\)/i.test(hit.title)) return false;
    if (/erstatningsansvar/i.test(hit.bodyText ?? hit.snippet)) return false;
    return false;
  }
  if (/\(eøs-referanser\)/i.test(hit.title) && textRelevanceScore(hay, profile) < 0.2) {
    return false;
  }
  return true;
}

const AI_RELEVANCE_CANDIDATE_CAP = 120;

/** Deterministisk dossier-treff + utvidet mengde til lokal AI-relevans. */
export function buildAiRelevanceCandidateHits(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: {
    englishQueries?: string[];
    englishTerms?: string[];
    logOmissions?: boolean;
  } = {},
): { deterministic: SakssokSourceHit[]; candidates: SakssokSourceHit[] } {
  const deterministic = filterHitsForDossier(hits, profile, options);
  const deterministicIds = new Set(deterministic.map((h) => h.id));
  const subject = profile.subjectMatter ?? buildSubjectMatterProfile(profile.query);
  const englishQueries = [
    ...(options.englishQueries ?? []),
    ...(options.englishTerms?.filter((t) => t.includes(' ')) ?? []),
  ];

  const scoredExtras: Array<{ hit: SakssokSourceHit; score: number }> = [];
  for (const hit of hits) {
    if (deterministicIds.has(hit.id)) continue;
    const hay = haystackForHit(hit);
    if (hit.sourceType === 'eurlex') {
      if (englishQueries.length > 0 && haystackMatchesAnyEurLexEnglishQuery(hay, englishQueries)) {
        scoredExtras.push({ hit, score: 0.5 });
      }
      continue;
    }
    if (hit.sourceType === 'lovdata') {
      if (passesLovdataDossierRelevance(hit, profile)) {
        scoredExtras.push({ hit, score: textRelevanceScore(hay, profile) });
      }
      continue;
    }
    if (isStortingetPublicationHit(hit)) {
      if (passesStortingetDossierRelevance(hit, profile)) {
        scoredExtras.push({ hit, score: textRelevanceScore(hay, profile) + 0.2 });
      }
      continue;
    }
    if (haystackMatchesSubjectMatterRelaxed(hay, subject)) {
      scoredExtras.push({ hit, score: textRelevanceScore(hay, profile) });
    }
  }
  scoredExtras.sort((a, b) => b.score - a.score);
  const extras = scoredExtras
    .slice(0, Math.max(0, AI_RELEVANCE_CANDIDATE_CAP - deterministic.length))
    .map((row) => row.hit);

  const candidates: SakssokSourceHit[] = [];
  const seen = new Set<string>();
  for (const hit of [...deterministic, ...extras]) {
    if (seen.has(hit.id)) continue;
    seen.add(hit.id);
    candidates.push(hit);
  }
  if (options.logOmissions !== false) {
    logAiRelevanceCandidateOmissions(hits, candidates, profile, options);
  }
  return { deterministic, candidates };
}

export type AiRelevanceCandidateOmitReason =
  | 'not_in_merged_hits'
  | 'deterministic_dossier'
  | 'relaxed_subject_miss'
  | 'lovdata_miss'
  | 'eurlex_miss'
  | 'candidate_cap'
  | 'duplicate_id';

export function logAiRelevanceCandidateOmissions(
  mergedHits: SakssokSourceHit[],
  candidates: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: { englishQueries?: string[]; englishTerms?: string[] } = {},
): void {
  const candidateIds = new Set(candidates.map((h) => h.id));
  const deterministicIds = new Set(
    filterHitsForDossier(mergedHits, profile, options).map((h) => h.id),
  );
  const subject = subjectForProfile(profile);
  for (const hit of mergedHits) {
    if (candidateIds.has(hit.id)) continue;
    if (!isStortingetPublicationHit(hit) && hit.sourceType !== 'stortinget') continue;
    const hay = haystackForHit(hit);
    let reason: AiRelevanceCandidateOmitReason = 'candidate_cap';
    if (hit.sourceType === 'lovdata') reason = 'lovdata_miss';
    else if (hit.sourceType === 'eurlex') reason = 'eurlex_miss';
    else if (deterministicIds.has(hit.id)) reason = 'duplicate_id';
    else if (isStortingetPublicationHit(hit) && passesStortingetDossierRelevance(hit, profile)) {
      reason = 'candidate_cap';
    } else if (!haystackMatchesSubjectMatterRelaxed(hay, subject)) reason = 'relaxed_subject_miss';
    sakssokLog('ai_relevance_candidate_omitted', {
      reason,
      url: hit.url,
      title: hit.title.slice(0, 120),
      body_chars: bodyTextForRelevance(hit).length,
      passes_post_enrich: isStortingetPublicationHit(hit)
        ? passesStortingetDossierRelevance(hit, profile)
        : undefined,
    });
  }
}

export function filterHitsForDossier(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: { englishQueries?: string[]; englishTerms?: string[] } = {},
): SakssokSourceHit[] {
  const englishQueries = [
    ...(options.englishQueries ?? []),
    ...(options.englishTerms?.filter((t) => t.includes(' ')) ?? []),
  ];
  return hits.filter((hit) => {
    if (hit.sourceType === 'eurlex') {
      const hay = haystackForHit(hit);
      if (englishQueries.length > 0 && haystackMatchesAnyEurLexEnglishQuery(hay, englishQueries)) {
        return true;
      }
      return haystackMatchesSubjectMatter(hay, subjectForProfile(profile));
    }
    if (hit.sourceType === 'lovdata') {
      return passesLovdataDossierRelevance(hit, profile);
    }
    if (isStortingetPublicationHit(hit)) {
      return passesStortingetDossierRelevance(hit, profile);
    }
    return passesDossierSectionRelevance(haystackForHit(hit), profile);
  });
}

export function filterSourceHits(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: {
    authorityMode?: boolean;
    dossierMode?: boolean;
    englishQueries?: string[];
    englishTerms?: string[];
    deferStortingetCatalog?: boolean;
  } = {},
): SakssokSourceHit[] {
  const englishTerms = options.englishTerms ?? [];
  const englishQueries =
    options.englishQueries ??
    englishQueriesForDossierFilter(englishTerms, []);
  return hits.filter((hit) => {
    const hay = haystackForHit(hit);
    if (hit.sourceType === 'eurlex') {
      if (englishQueries.length > 0 && haystackMatchesAnyEurLexEnglishQuery(hay, englishQueries)) {
        return true;
      }
      if (englishTerms.length > 0) {
        const phraseTerms = englishTerms.filter((t) => t.includes(' ') && t.trim().length >= 8);
        if (
          phraseTerms.length > 0 &&
          haystackMatchesAnyEurLexEnglishQuery(hay, phraseTerms)
        ) {
          return true;
        }
      }
      const subject = subjectForProfile(profile);
      if (haystackMatchesSubjectMatter(hay, subject)) return true;
      return haystackMatchesSubjectMatterRelaxed(hay, subject);
    }
    if (hit.sourceType === 'lovdata') return passesLovdataDossierRelevance(hit, profile);
    if (options.dossierMode && isStortingetPublicationHit(hit)) {
      if (passesStortingetDossierRelevance(hit, profile)) return true;
      if (options.deferStortingetCatalog && stortingetPublicationNeedsDeferredRelevance(hit)) {
        return true;
      }
      return false;
    }
    if (options.dossierMode) return passesDossierSectionRelevance(hay, profile);
    if (options.authorityMode) {
      return (
        haystackMatchesSubjectMatter(hay, subjectForProfile(profile)) &&
        passesAuthorityRelevance(hay, profile)
      );
    }
    return (
      haystackMatchesSubjectMatter(hay, subjectForProfile(profile)) &&
      passesRelevanceThreshold(hay, profile)
    );
  });
}