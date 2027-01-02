import type { StortingetSakDetail } from '@/lib/stortinget';
import { exactOfficialCaseTitle, officialPrimaryRefs, type OfficialRelatedEvidence } from './official-related-evidence';

export const CONTEXT_MODULE_ANCHOR = 'sak-kontekst';
export const PENSION_REVIEW = {
  kind: 'otp-minimum' as const,
  caseId: '200614',
  officialTitle: 'Representantforslag fra stortingsrepresentantene Marie Sneve Martinussen, Mímir Kristjánsson og Terje Kollbotn om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
  publicationId: 'dok8-202627-090s',
  reference: 'Dokument 8:90 S (2026-2027)',
  point: 8,
  quote: 'Stortinget ber regjeringen øke pensjonsinnskuddssatsen i obligatorisk tjenestepensjon til minimum fire prosent.',
  publicationUrl: 'https://www.stortinget.no/no/saker-og-publikasjoner/publikasjoner/representantforslag/2026-2027/dok8-202627-090s/',
  governmentUrl: 'https://www.regjeringen.no/no/tema/pensjon-trygd-og-sosiale-tjenester/pensjonsreform/sporsmal-og-svar-om-pensjon/a-til-a/id594893/',
  navUrl: 'https://www.nav.no/grunnbelopet',
  reviewedOn: '2027-01-02',
  reviewedFrom: Date.parse('2027-01-01T23:00:00Z'),
  reviewUntil: Date.parse('2027-01-31T23:00:00Z'),
  gEffectiveOn: '2026-05-01',
  gReviewUntil: Date.parse('2027-04-30T22:00:00Z'),
  g: 136549,
  maxG: 12,
  currentPercent: 2,
  proposedPercent: 4,
  example: 500000,
} as const;

export type ContextModuleReview = typeof PENSION_REVIEW;
const reviewedModules: readonly ContextModuleReview[] = [PENSION_REVIEW];
export type ContextModule = { review: ContextModuleReview; checkedAtMs: number; expiresAtMs: number };
export const STATUS_VALID_MS = 15 * 60 * 1000;

export type ContextEligibility = {
  caseId: string;
  displayedId: string;
  displayedStatus: string;
  displayedNumericStatus?: number;
  metadata?: { status: string; ferdigbehandlet: boolean | null } | null;
  detail: StortingetSakDetail;
  evidence: OfficialRelatedEvidence | null;
};
const normalize = (value: unknown) => typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
const noDecision = (value: unknown) => value == null || (typeof value === 'string' && value.trim() === '');
function sameSource(raw: string, canonical: string) {
  try {
    const url = new URL(raw.startsWith('//') ? 'https:' + raw : raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.search && !url.hash &&
      ['www.stortinget.no', 'stortinget.no'].includes(url.hostname) &&
      'https://www.stortinget.no' + url.pathname.toLowerCase().replace(/\/+$/, '') + '/' === canonical;
  } catch { return false; }
}
function exactPending(review: ContextModuleReview, detail: StortingetSakDetail | null): boolean {
  if (!detail || exactOfficialCaseTitle(review.caseId, detail.id, detail.tittel) !== review.officialTitle ||
      ![2, 3].includes(detail.status ?? -1) || detail.ferdigbehandlet !== false ||
      normalize(detail.henvisning) !== review.reference ||
      ![detail.innstillingstekst, detail.kortvedtak, detail.vedtakstekst].every(noDecision)) return false;
  const refs = officialPrimaryRefs(review.caseId, detail);
  return refs.length === 1 && refs[0].id === review.publicationId &&
    refs[0].canonicalUrl === review.publicationUrl && refs[0].kind === 'representantforslag';
}
/** A reviewed case/point is not a keyword match. Cached data can disqualify, never independently confirm. */
export function reviewedContextCandidate(input: ContextEligibility, nowMs: number): ContextModuleReview | null {
  const review = reviewedModules.find(item => item.caseId === input.caseId);
  if (!review || !Number.isFinite(nowMs) || nowMs < review.reviewedFrom ||
      nowMs >= Math.min(review.reviewUntil, review.gReviewUntil) ||
      input.displayedId !== review.caseId || input.displayedStatus !== 'pending' ||
      (input.displayedNumericStatus != null && ![2, 3].includes(input.displayedNumericStatus)) ||
      (input.metadata != null && (input.metadata.status !== 'pending' || input.metadata.ferdigbehandlet === true)) ||
      !exactPending(review, input.detail) || input.evidence?.issueId !== review.caseId ||
      input.evidence.officialTitle !== review.officialTitle ||
      !input.evidence.passages.some(passage => passage.documentId === review.publicationId &&
        sameSource(passage.sourceUrl, review.publicationUrl) && normalize(passage.quote) === review.quote)) return null;
  return review;
}
export function confirmContextModule(input: ContextEligibility, freshDetail: StortingetSakDetail | null, checkedAtMs: number, nowMs: number): ContextModule | null {
  const review = reviewedContextCandidate(input, nowMs);
  if (!review || !Number.isFinite(checkedAtMs) || checkedAtMs < review.reviewedFrom ||
      checkedAtMs > nowMs || nowMs >= checkedAtMs + STATUS_VALID_MS || !exactPending(review, freshDetail)) return null;
  return { review, checkedAtMs, expiresAtMs: Math.min(checkedAtMs + STATUS_VALID_MS, review.reviewUntil, review.gReviewUntil) };
}

/** Whole NOK input, integer øre results. No personal profile or server call. */
export function pensionContributionExample(review: ContextModuleReview, raw: string) {
  const normalized = raw.trim().replace(/[ \u00a0\u202f]/g, '');
  if (!/^\d{1,12}$/.test(normalized)) return null;
  const earnings = Number(normalized);
  const cap = review.g * review.maxG;
  const basis = Math.min(earnings, cap);
  const currentOre = basis * review.currentPercent;
  const proposedOre = basis * review.proposedPercent;
  return { earnings, basis, cap, currentOre, proposedOre, differenceOre: proposedOre - currentOre };
}
