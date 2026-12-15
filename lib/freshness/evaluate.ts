import { resolveFreshnessConfig, type FreshnessConfig } from '@/lib/freshness/config';
import type {
  FreshnessDecision,
  FreshnessDecisionFacts,
  FreshnessExceptionKind,
  FreshnessReasonCode,
} from '@/lib/freshness/types';
import { ageWholeDays, isOlderThanDays, isWithinLastDays, parseActivityIso } from '@/lib/freshness/time';

function recentException(
  at: string | null | undefined,
  nowMs: number,
  recentDays: number,
): boolean {
  if (at == null) return false;
  const ms = parseActivityIso(at);
  if (ms == null) return false;
  return isWithinLastDays(ms, nowMs, recentDays);
}

export function evaluateFreshness(
  facts: FreshnessDecisionFacts,
  now: Date = new Date(),
  config: Partial<FreshnessConfig> = {},
): FreshnessDecision {
  const full = resolveFreshnessConfig(config);
  const nowMs = now.getTime();
  const lastMs = parseActivityIso(facts.last_activity_at);
  if (lastMs == null) {
    return { allowed: false, reason: 'stale_no_exception' };
  }

  const stale = isOlderThanDays(lastMs, nowMs, full.staleDays);
  if (!stale) {
    return { allowed: true, reason: 'fresh' };
  }

  if (recentException(facts.related_new_item_at, nowMs, full.recentDays)) {
    return {
      allowed: true,
      reason: 'exception_new_related_item',
      exception: 'new_related_item',
    };
  }

  if (facts.passes_research_threshold === true) {
    return {
      allowed: true,
      reason: 'exception_research_threshold',
      exception: 'research_threshold',
    };
  }

  if (recentException(facts.latest_opinion_at, nowMs, full.recentDays)) {
    return {
      allowed: true,
      reason: 'exception_recent_opinion',
      exception: 'recent_opinion',
    };
  }

  return { allowed: false, reason: 'stale_no_exception' };
}

export function freshnessAgeDaysForLog(
  facts: FreshnessDecisionFacts,
  now: Date = new Date(),
): number {
  const lastMs = parseActivityIso(facts.last_activity_at);
  if (lastMs == null) return -1;
  return ageWholeDays(lastMs, now.getTime());
}

export function mapExceptionToReason(exception: FreshnessExceptionKind): FreshnessReasonCode {
  switch (exception) {
    case 'new_related_item':
      return 'exception_new_related_item';
    case 'research_threshold':
      return 'exception_research_threshold';
    case 'recent_opinion':
      return 'exception_recent_opinion';
    default: {
      const _exhaustive: never = exception;
      return _exhaustive;
    }
  }
}