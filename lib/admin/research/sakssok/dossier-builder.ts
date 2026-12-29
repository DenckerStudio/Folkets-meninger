import { applyClaimValidation, dropOrFlagClaims } from '@/lib/admin/research/sakssok/claim-validator';
import {
  extractArgumentExcerpt,
  extractPositionHolderLabel,
  extractRelevantExcerpt,
} from '@/lib/admin/research/sakssok/excerpt-extract';
import {
  filterHitsForDossier,
  haystackForHit,
} from '@/lib/admin/research/sakssok/hit-relevance';
import {
  classifySourceStanceWithLocalAi,
  writeStatusSummaryWithLocalAi,
} from '@/lib/admin/research/sakssok/local-ai';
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

const AGAINST_RE = /\bmot\b|kritiser|kritikk|bekymr|risiko|farlig|\bnei\b/i;
const FOR_RE =
  /\bstøtte[r]?\b|\bargumenter\s+for\b|\bpositiv\b|\bfavør\b|\bfordel\b|\bja\b/i;

function heuristicStance(hit: SakssokSourceHit): 'for' | 'against' | 'neutral' {
  const hay = `${hit.title} ${hit.bodyText ?? hit.snippet}`;
  if (AGAINST_RE.test(hay)) return 'against';
  if (FOR_RE.test(hay)) return 'for';
  return 'neutral';
}

async function stanceForHit(
  hit: SakssokSourceHit,
  problemStatement: string,
): Promise<'for' | 'against' | 'neutral'> {
  const fromAi = await classifySourceStanceWithLocalAi({
    problemStatement,
    title: hit.title,
    excerpt: hit.bodyText ?? hit.snippet,
  });
  if (fromAi) return fromAi;
  return heuristicStance(hit);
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
  profile: SakssokRelevanceProfile,
): SakssokClaim {
  const sourceText = hit.bodyText ?? hit.snippet;
  const holder = extractPositionHolderLabel(text);
  const base = {
    text: text.trim(),
    url: hit.url,
    date: resolveHitIsoDate(hit),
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

export async function buildDossierFromHits(input: {
  problemStatement: string;
  hits: SakssokSourceHit[];
  loadNotes?: string[];
  relevanceProfile: SakssokRelevanceProfile;
}): Promise<SakssokDossier> {
  const relevantHits = filterHitsForDossier(input.hits, input.relevanceProfile);
  const lovhits = relevantHits.filter((h) => h.sourceType === 'lovdata');
  const primaryLov = pickRegulationHit(lovhits, input.relevanceProfile);
  const nonLov = relevantHits.filter((h) => h.sourceType !== 'lovdata');

  const forHits: SakssokSourceHit[] = [];
  const againstHits: SakssokSourceHit[] = [];
  const neutralHits: SakssokSourceHit[] = [];

  for (const hit of nonLov.slice(0, 24)) {
    const stance = await stanceForHit(hit, input.problemStatement);
    if (stance === 'for') forHits.push(hit);
    else if (stance === 'against') againstHits.push(hit);
    else neutralHits.push(hit);
  }

  const argumentPool = [...forHits, ...againstHits, ...neutralHits];
  const rawFor: SakssokClaim[] = [];
  const rawAgainst: SakssokClaim[] = [];
  for (const hit of argumentPool) {
    const source = hit.bodyText ?? hit.snippet;
    const excerpt = extractArgumentExcerpt(source, input.relevanceProfile, 300);
    if (!excerpt) continue;
    const stance = await stanceForHit(hit, input.problemStatement);
    const claim = claimFromHit(hit, excerpt, input.relevanceProfile);
    if (stance === 'for') rawFor.push(claim);
    else if (stance === 'against') rawAgainst.push(claim);
  }

  const argumentsFor = verifiedClaims(rawFor.filter((c) => isKnownIsoDate(c.date))).slice(0, 6);
  const argumentsAgainst = verifiedClaims(
    rawAgainst.filter((c) => isKnownIsoDate(c.date)),
  ).slice(0, 6);
  const claimsWithoutDate = verifiedClaims(
    [...rawFor, ...rawAgainst].filter((c) => !isKnownIsoDate(c.date)),
  );

  const positionHits = [...neutralHits, ...forHits, ...againstHits].filter((h) =>
    ['etat', 'interesseorganisasjon', 'regjeringen', 'stortinget'].includes(h.sourceType),
  );
  const positions = verifiedClaims(
    positionHits
      .slice(0, 12)
      .map((hit) => {
        const source = hit.bodyText ?? hit.snippet;
        const text = extractRelevantExcerpt(source, input.relevanceProfile, 320);
        return claimFromHit(hit, text, input.relevanceProfile);
      })
      .filter((c) => c.text.length >= 40),
  ).slice(0, 8);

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
  });

  const fallbackSummary = `Kilder om «${input.problemStatement.trim()}» gir ${verifiedCount} verifiserte utsagn fra ${relevantHits.length} relevante kilder — sjekk lovutdrag og lenker før publisering.`;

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
    ...(claimsWithoutDate.length > 0 ? { claims_without_date: claimsWithoutDate } : {}),
    gaps,
    missing_counterpart: missingCounterpart,
    generated_at: new Date().toISOString(),
  };
}