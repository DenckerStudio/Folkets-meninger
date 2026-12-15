/**
 * Uenighetsdata fra debattoppsummeringer (standpoints JSON).
 * `share_pct` er valgfritt per standpunkt; `analyzed_comment_count` på pakken.
 */

export type DebateStandpointMetrics = {
  label: string;
  approxCommentCount: string;
  sharePct: number | null;
};

export type ParsedDebatePackageMetrics = {
  analyzedCommentCount: number | null;
  standpoints: DebateStandpointMetrics[];
};

function parseSharePct(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  if (raw < 0 || raw > 100) return null;
  return raw;
}

export function parseStandpointRow(raw: unknown): DebateStandpointMetrics | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const label = typeof row.label === 'string' ? row.label.trim() : '';
  if (!label) return null;
  const approxCommentCount =
    typeof row.approx_comment_count === 'string' ? row.approx_comment_count.trim() : '';
  if (!approxCommentCount) return null;
  return {
    label,
    approxCommentCount,
    sharePct: parseSharePct(row.share_pct),
  };
}

export function parseDebatePackageMetrics(input: {
  standpoints: unknown;
  analyzedCommentCount?: unknown;
}): ParsedDebatePackageMetrics {
  const standpoints: DebateStandpointMetrics[] = [];
  if (Array.isArray(input.standpoints)) {
    for (const item of input.standpoints) {
      const parsed = parseStandpointRow(item);
      if (parsed) standpoints.push(parsed);
    }
  }

  let analyzedCommentCount: number | null = null;
  if (typeof input.analyzedCommentCount === 'number' && Number.isFinite(input.analyzedCommentCount)) {
    if (input.analyzedCommentCount >= 0) {
      analyzedCommentCount = Math.floor(input.analyzedCommentCount);
    }
  }

  return { analyzedCommentCount, standpoints };
}

export type DisagreementEvaluation =
  | { status: 'missing_data'; reason: 'no_share_pct' | 'low_analyzed_count' }
  | { status: 'fail'; maxSharePct: number }
  | { status: 'pass'; maxSharePct: number };

export function evaluateDebateDisagreement(input: {
  packageMetrics: ParsedDebatePackageMetrics;
  maxDominantSharePct: number;
  minAnalyzedCommentCount: number;
}): DisagreementEvaluation {
  const shares = input.packageMetrics.standpoints
    .map((s) => s.sharePct)
    .filter((s): s is number => s !== null);
  if (shares.length === 0) {
    return { status: 'missing_data', reason: 'no_share_pct' };
  }

  const analyzed = input.packageMetrics.analyzedCommentCount;
  if (analyzed === null || analyzed < input.minAnalyzedCommentCount) {
    return { status: 'missing_data', reason: 'low_analyzed_count' };
  }

  const maxSharePct = Math.max(...shares);
  if (maxSharePct > input.maxDominantSharePct) {
    return { status: 'fail', maxSharePct };
  }
  return { status: 'pass', maxSharePct };
}