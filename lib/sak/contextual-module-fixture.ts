// Synthetic, fixed-time fixture for unit tests and the opt-in E2E route; not a production input.
import { PENSION_REVIEW, STATUS_VALID_MS, type ContextEligibility } from './contextual-module';
export const FIXTURE_NOW = Date.parse('2027-01-02T12:00:00Z');
export function contextFixture(scenario = 'eligible'): ContextEligibility {
  const r = PENSION_REVIEW;
  const input: ContextEligibility = {
    caseId: r.caseId, displayedId: r.caseId, displayedStatus: 'pending', displayedNumericStatus: 3,
    metadata: { status: 'pending', ferdigbehandlet: false },
    detail: { id: 200614, tittel: r.officialTitle, status: 3, ferdigbehandlet: false, henvisning: r.reference,
      publikasjon_referanse_liste: [{ eksport_id: r.publicationId, lenke_tekst: r.reference, lenke_url: r.publicationUrl, type: 2 }] },
    evidence: { issueId: r.caseId, officialTitle: r.officialTitle, passages: [{ documentId: r.publicationId, documentTitle: r.reference, sourceUrl: r.publicationUrl, quote: r.quote }] },
  };
  if (scenario === 'unrelated') { input.caseId = '200192'; input.displayedId = '200192'; }
  if (scenario === 'unknown') delete input.detail.status;
  if (scenario === 'contradictory') input.metadata = { status: 'closed', ferdigbehandlet: true };
  if (scenario === 'wrong-source') input.evidence!.passages[0].sourceUrl = 'https://example.invalid/';
  return input;
}
export const fixtureCheckedAt = (scenario: string) => scenario === 'stale' ? FIXTURE_NOW - STATUS_VALID_MS : FIXTURE_NOW;
