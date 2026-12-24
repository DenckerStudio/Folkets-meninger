import type { PartikartetVoteFetchStats } from '@/lib/partikartet/vote-fetch';

export const PARTIKARTET_UPSTREAM_FAILURE_RATIO_THRESHOLD = 0.5;
export const PARTIKARTET_MIN_ISSUES_FOR_FAILURE_RATIO = 5;

export function totalUpstreamAttempts(stats: PartikartetVoteFetchStats): number {
  return stats.sakVoteringerAttempts + stats.voteringsresultatAttempts;
}

export function totalUpstreamFailures(stats: PartikartetVoteFetchStats): number {
  return stats.sakVoteringerFailures + stats.voteringsresultatFailures;
}

/** Do not store degraded evaluations in long-lived `unstable_cache`. */
export function shouldNotCachePartikartetBase(args: {
  issuesScanned: number;
  voteringsEvaluated: number;
  issuesWithVoteSignal: number;
  upstream: PartikartetVoteFetchStats;
}): boolean {
  const { issuesScanned, voteringsEvaluated, issuesWithVoteSignal, upstream } = args;
  if (issuesScanned === 0) return false;

  const attempts = totalUpstreamAttempts(upstream);
  const failures = totalUpstreamFailures(upstream);

  if (voteringsEvaluated === 0 && failures > 0) {
    return true;
  }

  if (issuesWithVoteSignal > 0 && voteringsEvaluated === 0 && failures > 0) {
    return true;
  }

  if (
    issuesScanned >= PARTIKARTET_MIN_ISSUES_FOR_FAILURE_RATIO &&
    attempts > 0 &&
    failures / attempts >= PARTIKARTET_UPSTREAM_FAILURE_RATIO_THRESHOLD
  ) {
    return true;
  }

  return false;
}