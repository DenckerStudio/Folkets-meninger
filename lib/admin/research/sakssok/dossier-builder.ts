import { applyClaimValidation, dropOrFlagClaims } from '@/lib/admin/research/sakssok/claim-validator';
import {
  groundedExcerptFromHit,
  groundedPositionText,
} from '@/lib/admin/research/sakssok/grounded-claim';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import type { SakssokClaim, SakssokDossier } from '@/lib/admin/research/sakssok/schema';

function isoDateFromHit(hit: SakssokSourceHit): string {
  if (hit.publishedAt) {
    const parsed = new Date(hit.publishedAt);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(hit.publishedAt)) return hit.publishedAt;
  }
  return new Date().toISOString().slice(0, 10);
}

const AGAINST_RE = /\bmot\b|kritikk|bekymr|risiko|farlig|nei\b/i;
const FOR_RE = /\bfor\b|støtte|positiv|fordel|ja\b/i;

function splitSupportOppose(hits: SakssokSourceHit[]): {
  forHits: SakssokSourceHit[];
  againstHits: SakssokSourceHit[];
  neutralHits: SakssokSourceHit[];
} {
  const forHits: SakssokSourceHit[] = [];
  const againstHits: SakssokSourceHit[] = [];
  const neutralHits: SakssokSourceHit[] = [];
  for (const hit of hits) {
    const hay = `${hit.title} ${hit.bodyText ?? hit.snippet}`;
    if (AGAINST_RE.test(hay)) againstHits.push(hit);
    else if (FOR_RE.test(hay)) forHits.push(hit);
    else neutralHits.push(hit);
  }
  return { forHits, againstHits, neutralHits };
}

function claimFromHit(hit: SakssokSourceHit, text: string): SakssokClaim {
  const sourceText = hit.bodyText ?? hit.snippet;
  const base = {
    text: text.trim(),
    url: hit.url,
    date: isoDateFromHit(hit),
    holder_kind:
      hit.sourceType === 'interesseorganisasjon'
        ? ('organisasjon' as const)
        : hit.sourceType === 'etat'
          ? ('etat' as const)
          : hit.sourceType === 'regjeringen'
            ? ('regjering' as const)
            : ('annet' as const),
  };
  return applyClaimValidation(base, sourceText);
}

function verifiedClaims(claims: SakssokClaim[]): SakssokClaim[] {
  return dropOrFlagClaims(claims, 'drop').filter((c) => c.verified);
}

export function buildDossierFromHits(input: {
  problemStatement: string;
  hits: SakssokSourceHit[];
  loadNotes?: string[];
}): SakssokDossier {
  const lovhits = input.hits.filter((h) => h.sourceType === 'lovdata');
  const primaryLov = lovhits[0] ?? null;
  const { forHits, againstHits, neutralHits } = splitSupportOppose(
    input.hits.filter((h) => h.sourceType !== 'lovdata'),
  );

  const argumentsFor = verifiedClaims(
    [...forHits, ...neutralHits.slice(0, 2)].slice(0, 6).map((hit) =>
      claimFromHit(hit, groundedExcerptFromHit(hit)),
    ),
  );
  const argumentsAgainst = verifiedClaims(
    againstHits.slice(0, 6).map((hit) => claimFromHit(hit, groundedExcerptFromHit(hit))),
  );

  const positions = verifiedClaims(
    input.hits
      .filter((h) =>
        ['etat', 'interesseorganisasjon', 'regjeringen', 'stortinget'].includes(h.sourceType),
      )
      .slice(0, 8)
      .map((hit) => claimFromHit(hit, groundedPositionText(hit))),
  );

  const timeline = input.hits
    .filter((h) => h.publishedAt)
    .slice(0, 12)
    .map((hit) => ({
      date: isoDateFromHit(hit),
      label: hit.title,
      url: hit.url,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const missingCounterpart =
    argumentsFor.length === 0 || argumentsAgainst.length === 0
      ? argumentsFor.length === 0
        ? 'Ingen verifiserte argumenter for funnet i kildene som ble hentet.'
        : 'Ingen verifiserte argumenter mot funnet i kildene som ble hentet.'
      : null;

  const gaps: string[] = [...(input.loadNotes ?? [])];
  if (!primaryLov) gaps.push('Ingen tydelig lov-/forskriftshenvisning i Lovdata-indeksen.');
  if (input.hits.filter((h) => h.sourceType === 'eurlex').length === 0) {
    gaps.push('Ingen EUR-Lex-treff for EU/EØS-delen.');
  }
  if (input.hits.filter((h) => h.unreadable).length > 0) {
    gaps.push('Minst én kilde hadde ikke lesbar fulltekst (kun tittel/ingress er brukt).');
  }

  const verifiedCount =
    argumentsFor.length + argumentsAgainst.length + positions.length;

  return {
    status_summary: `Sakssøk for «${input.problemStatement.trim()}» med ${verifiedCount} verifiserte påstander fra ${input.hits.length} unike kilder. All tekst er hentet fra kildesnutter — vurder lovutdrag og referanser selv.`,
    regulation: primaryLov
      ? {
          reference: primaryLov.title,
          excerpt: (primaryLov.bodyText ?? primaryLov.snippet).slice(0, 900),
          url: primaryLov.url,
          date: isoDateFromHit(primaryLov),
          attribution: 'Lovdata (NLOD 2.0)',
          ...(primaryLov.unreadable ? { unreadable: true } : {}),
        }
      : null,
    arguments_for: argumentsFor,
    arguments_against: argumentsAgainst,
    positions,
    timeline,
    gaps,
    missing_counterpart: missingCounterpart,
    generated_at: new Date().toISOString(),
  };
}