import type { FreshnessLogPayload } from '@/lib/freshness/types';

/** Strukturert logg uten persondata. */
export function logFreshnessBlocked(payload: FreshnessLogPayload): void {
  console.info('[freshness] blocked', {
    scope: payload.scope,
    kind: payload.kind,
    id: payload.id,
    reason: payload.reason,
    exception: payload.exception ?? null,
    last_activity_at: payload.last_activity_at,
    related_new_item_at: payload.related_new_item_at ?? null,
    latest_opinion_at: payload.latest_opinion_at ?? null,
    passes_research_threshold: payload.passes_research_threshold ?? null,
    age_days: payload.age_days,
  });
}