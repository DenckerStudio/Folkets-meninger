import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import {
  buildSubjectMatterProfile,
  haystackMatchesAnyEurLexEnglishQuery,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';

export function haystackForHit(hit: SakssokSourceHit): string {
  return `${hit.title}\n${hit.bodyText ?? hit.snippet}\n${hit.outlet ?? ''}`.trim();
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