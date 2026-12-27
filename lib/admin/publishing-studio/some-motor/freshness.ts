import 'server-only';

import type { SomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import type { FreshnessConfig } from '@/lib/freshness/config';
import { evaluateFreshness, freshnessAgeDaysForLog } from '@/lib/freshness/evaluate';
import { loadFreshnessFactsForStortingetIssue } from '@/lib/freshness/load-facts';
import { logFreshnessBlocked } from '@/lib/freshness/log';
import { loadResearchTopicSeriousnessSummary } from '@/lib/admin/research/topic-service';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { getServiceSupabase } from '@/lib/supabase';

export type FreshnessEvalResult =
  | { ok: true }
  | { ok: false; reason: string };

function toFreshnessConfig(config: SomeMotorFreshnessConfig): Partial<FreshnessConfig> {
  return {
    staleDays: config.staleAfterDays,
    recentDays: config.recentActivityDays,
  };
}

async function passesResearchThresholdForIssue(
  issueId: string,
  minSeriousness: number,
): Promise<boolean> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return false;

  const service = getServiceSupabase();
  const { data } = await service
    .from('research_topics')
    .select('id, source_kind, cluster_id, reddit_signal_id, stortinget_issue_id, updated_at')
    .eq('stortinget_issue_id', issueId)
    .order('updated_at', { ascending: false })
    .limit(8);

  const topics = (data ?? []) as ResearchTopicRow[];
  if (!topics.length) return false;

  let best = 0;
  for (const topic of topics) {
    const summary = await loadResearchTopicSeriousnessSummary(topic);
    if (summary.seriousnessScore > best) {
      best = summary.seriousnessScore;
    }
  }
  return best >= minSeriousness;
}

function formatStaleReason(decision: ReturnType<typeof evaluateFreshness>): string {
  switch (decision.reason) {
    case 'stale_no_exception':
      return 'Saken er for gammel uten nylig relatert aktivitet, forskningsterskel eller brukermeninger.';
    case 'fresh':
      return 'Saken anses fersk.';
    case 'exception_new_related_item':
      return 'Unntak: ny relatert sak, høring eller votering.';
    case 'exception_research_threshold':
      return 'Unntak: temaet krysser forskningsterskelen.';
    case 'exception_recent_opinion':
      return 'Unntak: nye brukermeninger.';
    default: {
      const _exhaustive: never = decision.reason;
      return _exhaustive;
    }
  }
}

export async function evaluateSomeMotorIssueFreshness(args: {
  issueId: string;
  now: Date;
  config: SomeMotorFreshnessConfig;
}): Promise<FreshnessEvalResult> {
  const passesResearch = await passesResearchThresholdForIssue(
    args.issueId,
    args.config.researchSeriousnessMin,
  );
  const freshnessConfig = toFreshnessConfig(args.config);
  const facts = await loadFreshnessFactsForStortingetIssue(args.issueId, {
    passes_research_threshold: passesResearch,
    config: freshnessConfig,
    now: args.now,
  });
  const decision = evaluateFreshness(facts, args.now, freshnessConfig);

  if (decision.allowed) {
    return { ok: true };
  }

  logFreshnessBlocked({
    scope: 'some_motor',
    kind: facts.kind,
    id: facts.id,
    reason: decision.reason,
    exception: decision.exception,
    last_activity_at: facts.last_activity_at,
    related_new_item_at: facts.related_new_item_at ?? null,
    latest_opinion_at: facts.latest_opinion_at ?? null,
    passes_research_threshold: facts.passes_research_threshold,
    age_days: freshnessAgeDaysForLog(facts, args.now),
  });

  const ageDays = freshnessAgeDaysForLog(facts, args.now);
  return {
    ok: false,
    reason: `Sak ${args.issueId}: ${formatStaleReason(decision)} (siste aktivitet for ${ageDays} d siden, terskel ${args.config.staleAfterDays} d).`,
  };
}