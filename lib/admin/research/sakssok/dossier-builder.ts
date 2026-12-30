import { applyClaimValidation, dropOrFlagClaims } from '@/lib/admin/research/sakssok/claim-validator';
import {
  clipAtSentenceBoundary,
  extractPositionHolderLabel,
  extractRelevantExcerpt,
} from '@/lib/admin/research/sakssok/excerpt-extract';
import {
  filterHitsForDossier,
  haystackForHit,
} from '@/lib/admin/research/sakssok/hit-relevance';
import {
  extractArgumentsFromSourceWithRetry,
  fallbackArgumentProposition,
  proposeArgumentPropositionWithLocalAi,
  writeStatusSummaryWithLocalAi,
} from '@/lib/admin/research/sakssok/local-ai';
import { argumentQuoteDedupeKey } from '@/lib/admin/research/sakssok/argument-quote';
import { enrichHitForArgumentExtraction } from '@/lib/admin/research/sakssok/search-sources';
import type {
  SakssokArgumentExtractionDiagnostic,
  SakssokSourceFetchDiagnostic,
} from '@/lib/admin/research/sakssok/schema';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import type { SakssokClaim, SakssokDossier } from '@/lib/admin/research/sakssok/schema';
import {
  isKnownIsoDate,
  resolveHitIsoDate,
  SAKSSOK_UNKNOWN_DATE_LABEL,
} from '@/lib/admin/research/sakssok/source-dates';
import type { SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { textRelevanceScore } from '@/lib/admin/research/sakssok/query-terms';

export { SAKSSOK_UNKNOWN_DATE_LABEL };

function sourceLabelForHit(hit: SakssokSourceHit): string {
  return hit.outlet?.trim() || hit.domain || 'Kilde';
}

function holderKindForHit(
  hit: SakssokSourceHit,
): SakssokClaim['holder_kind'] {
  if (hit.sourceType === 'interesseorganisasjon') return 'organisasjon';
  if (hit.sourceType === 'etat') return 'etat';
  if (hit.sourceType === 'regjeringen') return 'regjering';
  if (hit.sourceType === 'stortinget') return 'politiker';
  if (hit.sourceType === 'fagmedium' || hit.sourceType === 'media') return 'media';
  return 'annet';
}

function claimFromHit(
  hit: SakssokSourceHit,
  text: string,
  holderOverride?: string | null,
): SakssokClaim {
  const sourceText = hit.bodyText ?? hit.snippet;
  const holder = holderOverride?.trim() || extractPositionHolderLabel(text);
  const base = {
    text: text.trim(),
    url: hit.url,
    date: resolveHitIsoDate(hit, { bodyText: sourceText }),
    source_label: holder ? `${holder} · ${sourceLabelForHit(hit)}` : sourceLabelForHit(hit),
    holder_kind: holderKindForHit(hit),
  };
  return applyClaimValidation(base, sourceText);
}

function verifiedClaims(claims: SakssokClaim[]): SakssokClaim[] {
  return dropOrFlagClaims(claims, 'drop').filter((c) => c.verified);
}

function pickRegulationHit(
  lovhits: SakssokSourceHit[],
  profile: SakssokRelevanceProfile,
): SakssokSourceHit | null {
  if (lovhits.length === 0) return null;
  let best = lovhits[0]!;
  let bestScore = textRelevanceScore(haystackForHit(best), profile);
  for (const hit of lovhits.slice(1, 12)) {
    const score = textRelevanceScore(haystackForHit(hit), profile);
    if (score > bestScore) {
      bestScore = score;
      best = hit;
    }
  }
  return best;
}

export async function collectArgumentsFromSources(
  hits: SakssokSourceHit[],
  problemStatement: string,
  argumentProposition: string,
  options: { fetchDiagnostics?: SakssokSourceFetchDiagnostic[] } = {},
): Promise<{
  rawFor: SakssokClaim[];
  rawAgainst: SakssokClaim[];
  extractionUnavailable: boolean;
  sourcesFailedCount: number;
  extractionDiagnostic: SakssokArgumentExtractionDiagnostic;
}> {
  const rawFor: SakssokClaim[] = [];
  const rawAgainst: SakssokClaim[] = [];
  const seenArgumentKeys = new Set<string>();
  const pool = hits
    .filter((h) => (h.bodyText ?? h.snippet).trim().length >= 100)
    .slice(0, 12);
  let extractionUnavailable = false;
  let sourcesFailedCount = 0;
  let attemptedSources = 0;
  let sourcesWithText = 0;
  let emptyExtractions = 0;
  let skippedUnreadable = 0;
  let extractedFor = 0;
  let extractedAgainst = 0;

  for (const hit of pool) {
    const enriched = await enrichHitForArgumentExtraction(hit, {
      fetchDiagnostics: options.fetchDiagnostics,
    });
    if (enriched.unreadable) {
      skippedUnreadable += 1;
      continue;
    }
    const source = decodeHtmlEntities(enriched.bodyText ?? enriched.snippet);
    if (source.trim().length < 80) continue;
    attemptedSources += 1;
    sourcesWithText += 1;

    const fromAi = await extractArgumentsFromSourceWithRetry({
      problemStatement,
      argumentProposition,
      title: enriched.title,
      sourceText: source,
    });

    if (fromAi.kind === 'ok') {
      if (fromAi.arguments.length === 0) {
        emptyExtractions += 1;
        continue;
      }
      for (const arg of fromAi.arguments) {
        const text = clipAtSentenceBoundary(decodeHtmlEntities(arg.quote), 320);
        const dedupeKey = argumentQuoteDedupeKey(text);
        if (seenArgumentKeys.has(dedupeKey)) continue;
        seenArgumentKeys.add(dedupeKey);
        const claim = claimFromHit(enriched, text, arg.holder);
        if (arg.stance === 'for') {
          rawFor.push(claim);
          extractedFor += 1;
        } else {
          rawAgainst.push(claim);
          extractedAgainst += 1;
        }
      }
      continue;
    }

    if (fromAi.kind === 'failed') {
      sourcesFailedCount += 1;
      extractionUnavailable = true;
    } else if (fromAi.kind === 'unconfigured') {
      extractionUnavailable = true;
    }
  }

  if (attemptedSources === 0 && pool.length > 0) {
    extractionUnavailable = true;
  }

  let extractionNote: string | null = null;
  if (emptyExtractions > 0 && extractedFor + extractedAgainst === 0 && !extractionUnavailable) {
    extractionNote = `Lokal AI fant ingen argumenter i ${emptyExtractions} kilder med lesbar tekst.`;
  }

  return {
    rawFor,
    rawAgainst,
    extractionUnavailable,
    sourcesFailedCount,
    extractionDiagnostic: {
      attempted_sources: attemptedSources,
      sources_with_text: sourcesWithText,
      extracted_for: extractedFor,
      extracted_against: extractedAgainst,
      empty_extractions: emptyExtractions,
      failed_extractions: sourcesFailedCount,
      skipped_unreadable: skippedUnreadable,
      note: extractionNote,
    },
  };
}

export async function buildDossierFromHits(input: {
  problemStatement: string;
  hits: SakssokSourceHit[];
  loadNotes?: string[];
  relevanceProfile: SakssokRelevanceProfile;
  englishQueries?: string[];
  englishTerms?: string[];
  fetchDiagnostics?: SakssokSourceFetchDiagnostic[];
  /** Treff allerede filtrert av lokal AI — ikke kjør strengt emnefilter på nytt. */
  hitsPreFilteredForDossier?: boolean;
}): Promise<SakssokDossier> {
  const relevantHits = input.hitsPreFilteredForDossier
    ? input.hits
    : filterHitsForDossier(input.hits, input.relevanceProfile, {
        englishQueries: input.englishQueries ?? [],
        englishTerms: input.englishTerms ?? [],
      });

  const lovhits = relevantHits.filter((h) => h.sourceType === 'lovdata');
  const primaryLov = pickRegulationHit(lovhits, input.relevanceProfile);

  const positionHits = relevantHits.filter((h) =>
    ['etat', 'interesseorganisasjon', 'regjeringen', 'stortinget'].includes(h.sourceType),
  );
  const positions = verifiedClaims(
    positionHits
      .slice(0, 12)
      .map((hit) => {
        const source = hit.bodyText ?? hit.snippet;
        const text = extractRelevantExcerpt(source, input.relevanceProfile, 320);
        return claimFromHit(hit, text);
      })
      .filter((c) => c.text.length >= 40),
  ).slice(0, 8);

  const propositionFromAi = await proposeArgumentPropositionWithLocalAi({
    problemStatement: input.problemStatement,
    sourceTitles: relevantHits.slice(0, 10).map((h) => h.title),
  });
  const argumentProposition =
    propositionFromAi ?? fallbackArgumentProposition(input.problemStatement);

  const {
    rawFor,
    rawAgainst,
    extractionUnavailable,
    sourcesFailedCount,
    extractionDiagnostic,
  } = await collectArgumentsFromSources(
    relevantHits,
    input.problemStatement,
    argumentProposition,
    { fetchDiagnostics: input.fetchDiagnostics },
  );

  const argumentsFor = verifiedClaims(rawFor).slice(0, 6);
  const argumentsAgainst = verifiedClaims(rawAgainst).slice(0, 6);

  const timeline = relevantHits
    .filter((h) => isKnownIsoDate(resolveHitIsoDate(h)))
    .map((hit) => ({
      date: resolveHitIsoDate(hit),
      label: hit.title,
      url: hit.url,
      source_label: sourceLabelForHit(hit),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 14);

  let argumentsExtractionNote: string | null = extractionDiagnostic.note ?? null;
  if (
    extractionUnavailable &&
    argumentsFor.length === 0 &&
    argumentsAgainst.length === 0
  ) {
    argumentsExtractionNote =
      'Argumenter for og mot kunne ikke hentes ut (lokal AI var utilgjengelig eller svarte ikke).';
  } else if (sourcesFailedCount > 0 && !argumentsExtractionNote) {
    argumentsExtractionNote =
      sourcesFailedCount === 1
        ? 'Lokal AI feilet for 1 kilde ved argumentuttrekk.'
        : `Lokal AI feilet for ${sourcesFailedCount} kilder ved argumentuttrekk.`;
  } else if (
    argumentsFor.length === 0 &&
    argumentsAgainst.length === 0 &&
    extractionDiagnostic.extracted_for + extractionDiagnostic.extracted_against > 0 &&
    !argumentsExtractionNote
  ) {
    argumentsExtractionNote = `Argumenter ble funnet i kilder (${extractionDiagnostic.extracted_for + extractionDiagnostic.extracted_against}), men ingen ble verifisert for visning.`;
  } else if (
    argumentsFor.length === 0 &&
    argumentsAgainst.length === 0 &&
    extractionDiagnostic.empty_extractions > 0 &&
    !argumentsExtractionNote
  ) {
    argumentsExtractionNote = `Ingen argumenter hentet ut (${extractionDiagnostic.empty_extractions} kilder ga tomt svar; ${extractionDiagnostic.skipped_unreadable} uleselige).`;
  }

  const missingCounterpart =
    argumentsFor.length === 0 || argumentsAgainst.length === 0
      ? argumentsFor.length === 0
        ? 'Ingen verifiserte argumenter for funnet i kildene som ble hentet.'
        : 'Ingen verifiserte argumenter mot funnet i kildene som ble hentet.'
      : null;

  const gaps: string[] = [...(input.loadNotes ?? [])];
  if (!primaryLov) gaps.push('Ingen tydelig lov-/forskriftshenvisning i Lovdata-indeksen.');
  if (relevantHits.filter((h) => h.sourceType === 'eurlex').length === 0) {
    gaps.push('Ingen EUR-Lex-treff for EU/EØS-delen.');
  }
  if (input.hits.filter((h) => h.unreadable).length > 0) {
    gaps.push('Minst én kilde hadde ikke lesbar fulltekst (kun tittel/ingress er brukt).');
  }

  const verifiedCount =
    argumentsFor.length + argumentsAgainst.length + positions.length;

  const sourceHaystacks = relevantHits.map((h) => haystackForHit(h));
  const statusFromAi = await writeStatusSummaryWithLocalAi({
    problemStatement: input.problemStatement,
    verifiedCount,
    sourceCount: relevantHits.length,
    sourceHaystacks,
    argumentsFor: argumentsFor.length,
    argumentsAgainst: argumentsAgainst.length,
  });

  const forN = argumentsFor.length;
  const againstN = argumentsAgainst.length;
  const balancedFallback =
    forN > 0 && againstN > 0
      ? `Kildene viser ulike syn på «${input.problemStatement.trim()}» (${forN} argumenter for og ${againstN} mot i mappen).`
      : `Kilder om «${input.problemStatement.trim()}» gir ${verifiedCount} verifiserte utsagn fra ${relevantHits.length} relevante kilder — sjekk lovutdrag og lenker før publisering.`;
  const fallbackSummary = balancedFallback;

  return {
    status_summary: statusFromAi ?? fallbackSummary,
    regulation: primaryLov
      ? {
          reference: primaryLov.title,
          excerpt: extractRelevantExcerpt(
            primaryLov.bodyText ?? primaryLov.snippet,
            input.relevanceProfile,
            900,
          ),
          url: primaryLov.url,
          date: resolveHitIsoDate(primaryLov),
          attribution: 'Lovdata (NLOD 2.0)',
          ...(primaryLov.unreadable ? { unreadable: true } : {}),
        }
      : null,
    arguments_for: argumentsFor,
    arguments_against: argumentsAgainst,
    positions,
    timeline,
    argument_proposition: argumentProposition,
    ...(argumentsExtractionNote ? { arguments_extraction_note: argumentsExtractionNote } : {}),
    ...(input.fetchDiagnostics && input.fetchDiagnostics.length > 0
      ? { fetch_diagnostics: input.fetchDiagnostics.slice(0, 40) }
      : {}),
    argument_extraction: extractionDiagnostic,
    gaps,
    missing_counterpart: missingCounterpart,
    generated_at: new Date().toISOString(),
  };
}