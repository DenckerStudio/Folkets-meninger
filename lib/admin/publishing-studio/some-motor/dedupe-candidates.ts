import type { SomeMotorAutoSourceKind, SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';

const SOURCE_PRIORITY: Record<SomeMotorAutoSourceKind, number> = {
  ord_vs_handling: 60,
  stortinget_activity: 50,
  traffic: 40,
  search: 30,
  debatten: 20,
  blog: 10,
};

/** Én kandidat per stortingssak — rikere / mer redaksjonell kilde vinner. */
export function dedupeSomeMotorCandidatesByIssue(
  candidates: SomeMotorCandidate[],
): SomeMotorCandidate[] {
  const bestByIssue = new Map<string, SomeMotorCandidate>();
  const withoutIssue: SomeMotorCandidate[] = [];

  for (const candidate of candidates) {
    const issueId = candidate.issueId?.trim();
    if (!issueId) {
      withoutIssue.push(candidate);
      continue;
    }
    const existing = bestByIssue.get(issueId);
    if (!existing) {
      bestByIssue.set(issueId, candidate);
      continue;
    }
    const nextScore = SOURCE_PRIORITY[candidate.autoSourceKind] ?? 0;
    const prevScore = SOURCE_PRIORITY[existing.autoSourceKind] ?? 0;
    if (nextScore > prevScore) {
      bestByIssue.set(issueId, candidate);
    }
  }

  return [...bestByIssue.values(), ...withoutIssue];
}