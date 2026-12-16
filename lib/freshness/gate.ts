import { evaluateFreshness, freshnessAgeDaysForLog } from '@/lib/freshness/evaluate';
import { loadFreshnessFactsForResearchTopic } from '@/lib/freshness/load-facts';
import { logFreshnessBlocked } from '@/lib/freshness/log';
import type { FreshnessConfig } from '@/lib/freshness/config';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';

export async function checkResearchTopicFreshness(input: {
  scope: 'poll_threshold' | 'wakeup_report';
  topic: ResearchTopicRow;
  issueId: string;
  passes_research_threshold: boolean;
  config?: Partial<FreshnessConfig>;
  now?: Date;
}): Promise<{ allowed: boolean }> {
  const now = input.now ?? new Date();
  const facts = await loadFreshnessFactsForResearchTopic(input.topic, input.issueId, {
    passes_research_threshold: input.passes_research_threshold,
    config: input.config,
    now,
  });
  const decision = evaluateFreshness(facts, now, input.config);
  if (!decision.allowed) {
    logFreshnessBlocked({
      scope: input.scope,
      kind: facts.kind,
      id: facts.id,
      reason: decision.reason,
      exception: decision.exception,
      last_activity_at: facts.last_activity_at,
      related_new_item_at: facts.related_new_item_at ?? null,
      latest_opinion_at: facts.latest_opinion_at ?? null,
      passes_research_threshold: facts.passes_research_threshold,
      age_days: freshnessAgeDaysForLog(facts, now),
    });
  }
  return { allowed: decision.allowed };
}