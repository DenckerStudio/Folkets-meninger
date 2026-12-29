import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import {
  buildSubjectMatterProfile,
  haystackMatchesEnglishTerms,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';

export function haystackForHit(hit: SakssokSourceHit): string {
  return `${hit.title}\n${hit.bodyText ?? hit.snippet}\n${hit.outlet ?? ''}`.trim();
}

function subjectForProfile(profile: SakssokRelevanceProfile) {
  return profile.subjectMatter ?? buildSubjectMatterProfile(profile.query);
}

/** Strengere filter for synlige seksjoner (posisjoner, argumenter, tidslinje for nyheter). */
function effectiveDossierRelevanceScore(
  haystack: string,
  profile: SakssokRelevanceProfile,
): number {
  const subject = subjectForProfile(profile);
  const base = textRelevanceScore(haystack, profile);
  if (haystackMatchesSubjectMatter(haystack, subject)) {
    return Math.max(base, 0.4);
  }
  return base;
}

export function passesDossierSectionRelevance(
  haystack: string,
  profile: SakssokRelevanceProfile,
): boolean {
  const subject = subjectForProfile(profile);
  if (!haystackMatchesSubjectMatter(haystack, subject)) return false;
  const subjectMatched = true;
  const conceptOk =
    passesRelevanceThreshold(haystack, profile) ||
    subjectMatched;
  const score = effectiveDossierRelevanceScore(haystack, profile);
  const authorityOk =
    passesAuthorityRelevance(haystack, profile) ||
    subjectMatched;
  return conceptOk && authorityOk && score >= 0.35;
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

export function filterHitsForDossier(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
  options: { englishTerms?: string[] } = {},
): SakssokSourceHit[] {
  const english = options.englishTerms ?? [];
  return hits.filter((hit) => {
    if (hit.sourceType === 'eurlex') {
      const hay = haystackForHit(hit);
      if (english.length > 0 && haystackMatchesEnglishTerms(hay, english)) return true;
      return haystackMatchesSubjectMatter(hay, subjectForProfile(profile));
    }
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
    if (hit.sourceType === 'eurlex') return true;
    if (hit.sourceType === 'lovdata') return passesLovdataDossierRelevance(hit, profile);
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