import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { stortingetPublicationHasSubstance } from '@/lib/admin/research/sakssok/source-fulltext';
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
  haystackMatchesSubjectMatterRelaxed,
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

/** Storting: emne kan stå i snippet/fulltekst — ikke bare korttittel som «Innst. 120 S». */
export function passesStortingetDossierRelevance(
  hit: SakssokSourceHit,
  profile: SakssokRelevanceProfile,
): boolean {
  const subject = subjectForProfile(profile);
  const hay = haystackForHit(hit);
  if (haystackMatchesSubjectMatter(hay, subject)) return true;
  if (haystackMatchesSubjectMatterRelaxed(hay, subject)) return true;
  const body = hit.bodyText?.trim() ?? '';
  if (body.length >= 80 && haystackMatchesSubjectMatterRelaxed(body, subject)) return true;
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
  const body = hit.bodyText?.trim() ?? '';
  if (body.length >= 200 && stortingetPublicationHasSubstance(body)) {
    return false;
  }
  return isStortingetCatalogStyleTitle(hit.title) || isStortingetSubstantivePublicationUrl(hit.url);
}

export function filterStortingetPublicationsAfterEnrich(
  hits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  return hits.filter((hit) => {
    if (!isStortingetPublicationHit(hit)) return true;
    return passesStortingetDossierRelevance(hit, profile);
  });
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
  options: { englishQueries?: string[]; englishTerms?: string[] } = {},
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
  return { deterministic, candidates };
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