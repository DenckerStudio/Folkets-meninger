import type { LinkedBlogCoverage, OfficialEditorialCandidate } from '@/lib/admin/editorial-insight/official-candidates';
import { getStortingetHoringPageUrl, getStortingetSakUrl } from '@/lib/stortinget-horinger';

type OpportunityAction =
  | 'already_recently_covered' | 'review_existing' | 'verify_coverage'
  | 'hold_rejected' | 'recover_existing' | 'assess_update' | 'investigate_source';

function actionFor(coverage: LinkedBlogCoverage | null): OpportunityAction {
  if (!coverage || coverage.unknown) return 'verify_coverage';
  if (coverage.recentPublished) return 'already_recently_covered';
  if (coverage.pending) return 'review_existing';
  if (coverage.rejected) return 'hold_rejected';
  if (coverage.expired) return 'recover_existing';
  if (coverage.olderPublished) return 'assess_update';
  // Zero linked coverage is not proof that an unlinked article does not exist.
  return 'investigate_source';
}

type CandidateSnapshot = {
  candidates: readonly OfficialEditorialCandidate[];
  casesAvailable: boolean;
  hearingsAvailable: boolean;
  coverageAvailable: boolean;
};

/** Discovery data only, never permission to draft, restore or publish. */
export function toOfficialOpportunities(snapshot: CandidateSnapshot) {
  const availability = {
    cases: snapshot.casesAvailable,
    hearings: snapshot.hearingsAvailable,
    coverage: snapshot.coverageAvailable,
  };
  if (!availability.cases || !availability.hearings || !availability.coverage) {
    return { ok: false as const, availability };
  }

  return {
    ok: true as const,
    availability,
    mode: 'editorial_discovery_only' as const,
    autoGenerate: false as const,
    candidates: snapshot.candidates.map(c => ({
      kind: c.kind, id: c.id, title: c.title,
      sourceState: c.sourceState,
      sourceDate: c.date,
      sourceDateKind: c.kind === 'hearing' ? 'registered_deadline' : 'last_updated',
      officialUrl: c.kind === 'hearing' ? getStortingetHoringPageUrl(c.id) : getStortingetSakUrl(c.id),
      linkedCoverage: c.coverage ? {
        recentPublished: c.coverage.recentPublished,
        olderPublished: c.coverage.olderPublished,
        pending: c.coverage.pending,
        expired: c.coverage.expired,
        rejected: c.coverage.rejected,
        unknown: c.coverage.unknown,
      } : null,
      nextAction: actionFor(c.coverage),
    })),
  };
}
