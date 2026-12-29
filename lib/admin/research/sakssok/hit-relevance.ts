import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';

export function haystackForHit(hit: SakssokSourceHit): string {
  return `${hit.title}\n${hit.bodyText ?? hit.snippet}\n${hit.outlet ?? ''}`.trim();
}

function matchedSubjectConcepts(
  haystack: string,
  profile: SakssokRelevanceProfile,
): number {
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  return subjectDistinctive.filter((c) =>
    c.variants.some((v) => haystackContainsVariant(haystack, v)),
  ).length;
}

function passesStrictSubjectCoverage(
  haystack: string,
  profile: SakssokRelevanceProfile,
): boolean {
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  if (subjectDistinctive.length === 0) return true;
  const matched = matchedSubjectConcepts(haystack, profile);
  if (matched === 0) return false;
  if (subjectDistinctive.length === 1) return true;
  if (matched >= 2) return true;
  const strongHit = subjectDistinctive.some(
    (c) =>
      c.id.length >= 5 &&
      c.variants.some((v) => haystackContainsVariant(haystack, v)),
  );
  return strongHit;
}

/** Strengere filter for synlige seksjoner (posisjoner, argumenter, tidslinje for nyheter). */
export function passesDossierSectionRelevance(
  haystack: string,
  profile: SakssokRelevanceProfile,
): boolean {
  if (!passesStrictSubjectCoverage(haystack, profile)) return false;
  const matched = matchedSubjectConcepts(haystack, profile);
  if (matched === 0) return false;
  const score = textRelevanceScore(haystack, profile);
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  const strongSubject = subjectDistinctive.some(
    (c) =>
      c.id.length >= 5 &&
      c.variants.some((v) => haystackContainsVariant(haystack, v)),
  );
  if (matched >= 2) return score >= 0.2;
  if (strongSubject) return score >= 0.14;
  return (
    passesRelevanceThreshold(haystack, profile) &&
    passesAuthorityRelevance(haystack, profile) &&
    score >= 0.72
  );
}

export function passesLovdataDossierRelevance(
  hit: SakssokSourceHit,
  profile: SakssokRelevanceProfile,
): boolean {
  const titleHay = hit.title;
  const bodyHay = `${hit.bodyText ?? hit.snippet}`;
  const subjectDistinctive = profile.concepts.filter(
    (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
  );
  if (subjectDistinctive.length === 0) {
    return textRelevanceScore(`${titleHay}\n${bodyHay}`, profile) >= 0.85;
  }
  const titleHit = subjectDistinctive.some((c) =>
    c.variants.some((v) => haystackContainsVariant(titleHay, v)),
  );
  const bodyHit = subjectDistinctive.some((c) =>
    c.variants.some((v) => haystackContainsVariant(bodyHay, v)),
  );
  if (titleHit) return true;
  if (bodyHit && textRelevanceScore(`${titleHay}\n${bodyHay}`, profile) >= 0.65) {
    return true;
  }
  if (/\(eøs-referanser\)/i.test(titleHay) && !titleHit && !bodyHit) {
    return false;
  }
  if (/erstatningsansvar/i.test(bodyHay) && !titleHit && !bodyHit) {
    return false;
  }
  return false;
}

export function filterHitsForDossier(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  return hits.filter((hit) => {
    if (hit.sourceType === 'lovdata') {
      return passesLovdataDossierRelevance(hit, profile);
    }
    return passesDossierSectionRelevance(haystackForHit(hit), profile);
  });
}

export function filterSourceHits(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: { authorityMode?: boolean; dossierMode?: boolean } = {},
): SakssokSourceHit[] {
  return hits.filter((hit) => {
    const hay = haystackForHit(hit);
    if (hit.sourceType === 'lovdata') return passesLovdataDossierRelevance(hit, profile);
    if (options.dossierMode) return passesDossierSectionRelevance(hay, profile);
    if (options.authorityMode) return passesAuthorityRelevance(hay, profile);
    return passesRelevanceThreshold(hay, profile);
  });
}