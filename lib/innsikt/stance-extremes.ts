export type StanceIssueAggregate = {
  issueId: string;
  title: string;
  enig: number;
  uenig: number;
  engaged: number;
};

export type SplitIssueRow = StanceIssueAggregate & {
  splitScore: number;
};

export type ConsensusIssueRow = StanceIssueAggregate & {
  dominancePercent: number;
  leading: 'enig' | 'uenig';
};

export function splitScoreFromCounts(enig: number, uenig: number, engaged: number): number {
  if (engaged <= 0) return 1;
  return Math.abs(enig - uenig) / engaged;
}

export function dominancePercentFromCounts(enig: number, uenig: number, engaged: number): number {
  if (engaged <= 0) return 0;
  return Math.round((Math.max(enig, uenig) / engaged) * 100);
}

export function sortMostSplitIssues(rows: StanceIssueAggregate[]): SplitIssueRow[] {
  return rows
    .map((row) => ({
      ...row,
      splitScore: splitScoreFromCounts(row.enig, row.uenig, row.engaged),
    }))
    .sort((a, b) => a.splitScore - b.splitScore || b.engaged - a.engaged);
}

export function sortMostConsensusIssues(rows: StanceIssueAggregate[]): ConsensusIssueRow[] {
  return rows
    .map((row) => {
      const dominancePercent = dominancePercentFromCounts(row.enig, row.uenig, row.engaged);
      const leading: 'enig' | 'uenig' = row.enig >= row.uenig ? 'enig' : 'uenig';
      return { ...row, dominancePercent, leading };
    })
    .sort((a, b) => b.dominancePercent - a.dominancePercent || b.engaged - a.engaged);
}