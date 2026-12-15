import type { SakVoteTotals } from '@/lib/stortinget';
import type { IssueStance } from '@/lib/stances/types';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';

export type EngagedStance = {
  issueId: string;
  stance: Extract<IssueStance, 'enig' | 'uenig'>;
};

export type StanceEngagedMajority = 'enig' | 'uenig' | 'tie';

export type UserMajorityAlignment = {
  alignedCount: number;
  comparableCount: number;
  /** Rounded whole percent; null when comparableCount is 0. */
  percent: number | null;
};

export type UserImpactPollIssue = {
  issueId: string;
  title: string;
};

export type UserProfileImpact = {
  opinionatedIssueCount: number;
  majorityAlignment: UserMajorityAlignment;
  pollIssues: UserImpactPollIssue[];
};

export function stanceEngagedMajority(forCount: number, againstCount: number): StanceEngagedMajority | null {
  const engaged = forCount + againstCount;
  if (!Number.isFinite(engaged) || engaged < MIN_PUBLIC_AGGREGATE_N) {
    return null;
  }
  if (forCount === againstCount) {
    return 'tie';
  }
  return forCount > againstCount ? 'enig' : 'uenig';
}

export function userStanceAlignsWithEngagedMajority(
  stance: EngagedStance['stance'],
  majority: StanceEngagedMajority,
): boolean {
  if (majority === 'tie') {
    return false;
  }
  return stance === majority;
}

export function issueTotalsComparableForMajority(totals: SakVoteTotals | undefined): boolean {
  if (!totals || totals.suppressed) {
    return false;
  }
  return totals.total >= MIN_PUBLIC_AGGREGATE_N;
}

export function computeUserMajorityAlignment(
  engagedStances: EngagedStance[],
  totalsByIssue: Record<string, SakVoteTotals>,
): UserMajorityAlignment {
  const seen = new Set<string>();
  let alignedCount = 0;
  let comparableCount = 0;

  for (const entry of engagedStances) {
    if (seen.has(entry.issueId)) {
      continue;
    }
    seen.add(entry.issueId);

    const totals = totalsByIssue[entry.issueId];
    if (!issueTotalsComparableForMajority(totals)) {
      continue;
    }

    const majority = stanceEngagedMajority(totals!.for, totals!.against);
    if (!majority || majority === 'tie') {
      continue;
    }

    comparableCount += 1;
    if (userStanceAlignsWithEngagedMajority(entry.stance, majority)) {
      alignedCount += 1;
    }
  }

  return {
    alignedCount,
    comparableCount,
    percent:
      comparableCount > 0 ? Math.round((alignedCount / comparableCount) * 100) : null,
  };
}

export function countUniqueEngagedIssues(engagedStances: EngagedStance[]): number {
  return new Set(engagedStances.map((row) => row.issueId)).size;
}

export function pickPollIssuesForUserStances(
  engagedStances: EngagedStance[],
  polls: Array<{ issueId: string; title: string }>,
): UserImpactPollIssue[] {
  const engagedIds = new Set(engagedStances.map((row) => row.issueId));
  const byIssue = new Map<string, UserImpactPollIssue>();

  for (const poll of polls) {
    if (!engagedIds.has(poll.issueId)) {
      continue;
    }
    const title = poll.title.trim();
    if (!title || byIssue.has(poll.issueId)) {
      continue;
    }
    byIssue.set(poll.issueId, { issueId: poll.issueId, title });
  }

  return [...byIssue.values()].sort((a, b) => a.title.localeCompare(b.title, 'nb'));
}