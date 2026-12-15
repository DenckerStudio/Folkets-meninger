import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';

export type WakeupAgreementEvaluation =
  | { status: 'missing_data'; reason: 'no_share_pct' | 'low_analyzed_count' }
  | { status: 'fail'; maxSharePct: number }
  | { status: 'pass'; maxSharePct: number; andelPerStandpunkt: Record<string, number> };

export function evaluateWakeupAgreement(input: {
  packageMetrics: ParsedDebatePackageMetrics;
  minDominantSharePct: number;
  minAnalyzedCommentCount: number;
}): WakeupAgreementEvaluation {
  const pairs = input.packageMetrics.standpoints
    .map((s) => ({ label: s.label, share: s.sharePct }))
    .filter((p): p is { label: string; share: number } => p.share !== null);

  if (pairs.length === 0) {
    return { status: 'missing_data', reason: 'no_share_pct' };
  }

  const analyzed = input.packageMetrics.analyzedCommentCount;
  if (analyzed === null || analyzed < input.minAnalyzedCommentCount) {
    return { status: 'missing_data', reason: 'low_analyzed_count' };
  }

  const maxSharePct = Math.max(...pairs.map((p) => p.share));
  const andelPerStandpunkt = Object.fromEntries(pairs.map((p) => [p.label, p.share]));

  if (maxSharePct < input.minDominantSharePct) {
    return { status: 'fail', maxSharePct };
  }

  return { status: 'pass', maxSharePct, andelPerStandpunkt };
}