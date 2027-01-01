import type { qualifyPendingCase } from './pending-case-qualification';

/** Trusted qualification is performed before projection. No arbitrary spreads or raw CMS records. */
export function toPendingCaseEvidenceSummary(result: Awaited<ReturnType<typeof qualifyPendingCase>>) {
  if (!result.ok) return { ok: false as const, status: result.status, reason: result.reason, autoGenerate: false as const };
  const { case: c, primarySource: p, lifecycle: l } = result;
  return {
    ok: true as const,
    mode: 'editorial_discovery_only' as const,
    evidenceFormat: 'compact_verified_source_v1' as const,
    autoGenerate: false as const,
    candidateEventKey: result.candidateEventKey,
    case: {
      id: c.id, sourceState: c.sourceState, reference: c.reference,
      officialUrl: c.officialUrl, registeredUpdateDate: c.registeredUpdateDate, verifiedAt: c.verifiedAt,
    },
    primarySource: {
      url: p.url, fetchedUrl: p.fetchedUrl, documentKind: p.documentKind, reference: p.reference,
      verifiedExcerptChars: p.excerpt.length, excerptTruncated: p.excerptTruncated,
    },
    lifecycle: {
      recentPublished: l.recentPublished, olderPublished: l.olderPublished, pending: l.pending,
      expired: l.expired, rejected: l.rejected, unknown: l.unknown,
    },
    nextAction: result.nextAction,
    thematicCoverage: result.thematicCoverage,
  };
}
