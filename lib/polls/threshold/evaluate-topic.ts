import { getResearchTopicById } from '@/lib/admin/research/topic-service';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { resolveResearchTopicSuggestedIssueId } from '@/lib/admin/research/topic-sak-poll';
import { loadLatestDebateSummaryForTopic } from '@/lib/research/debate-summaries/latest-for-topic';
import {
  DEFAULT_POLL_THRESHOLD_CONFIG,
  resolvePollThresholdConfig,
  type PollThresholdConfig,
} from '@/lib/polls/threshold/config';
import { evaluatePollThreshold } from '@/lib/polls/threshold/evaluate';
import {
  externalSignalsInBreadthWindow,
  deriveExternalThresholdBonuses,
} from '@/lib/polls/threshold/external-signals/threshold';
import type { TopicExternalSignalRow } from '@/lib/polls/threshold/external-signals/types';
import {
  assembleTopicSignals,
  type ActionSourceRow,
  type RedditSignalRow,
  type UserOpinionRow,
} from '@/lib/polls/threshold/signals';
import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';
import type { PollThresholdEvaluation } from '@/lib/polls/threshold/types';
import { getServiceSupabase } from '@/lib/supabase';

export type TopicThresholdEvalContext = {
  topic: ResearchTopicRow;
  issueId: string;
  evaluation: PollThresholdEvaluation;
  debateMetrics: ParsedDebatePackageMetrics | null;
};

async function loadRedditForTopic(topic: ResearchTopicRow): Promise<RedditSignalRow[]> {
  const service = getServiceSupabase();
  if (topic.source_kind === 'reddit' && topic.reddit_signal_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('id, score, num_comments, ai_relevance, contention, last_seen_at')
      .eq('id', topic.reddit_signal_id);
    return (data ?? []) as RedditSignalRow[];
  }
  if (topic.source_kind === 'cluster' && topic.cluster_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('id, score, num_comments, ai_relevance, contention, last_seen_at')
      .eq('cluster_id', topic.cluster_id);
    return (data ?? []) as RedditSignalRow[];
  }
  return [];
}

async function loadActionSources(clusterId: string | null): Promise<ActionSourceRow[]> {
  if (!clusterId) return [];
  const service = getServiceSupabase();
  const { data } = await service
    .from('action_sources')
    .select('id, url_canonical, fetched_at, published_at, signal_only')
    .eq('cluster_id', clusterId);
  return (data ?? []) as ActionSourceRow[];
}

async function loadUserOpinionsInWindow(
  issueId: string,
  sinceIso: string,
): Promise<UserOpinionRow[]> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('citizen_opinions')
    .select('id, created_at')
    .eq('stortinget_issue_id', issueId)
    .gte('created_at', sinceIso)
    .eq('author_kind', 'user');
  return (data ?? []) as UserOpinionRow[];
}

async function pollBlockingState(
  issueId: string,
  cooldownDays: number,
): Promise<{ hasBlocking: boolean; recentlyClosed: boolean }> {
  const service = getServiceSupabase();
  const { data: blockingId } = await service.rpc('n8n_blocking_poll_id', {
    p_issue_id: issueId,
  });
  if (blockingId) {
    return { hasBlocking: true, recentlyClosed: false };
  }

  const cutoff = new Date(Date.now() - cooldownDays * 86_400_000).toISOString();
  const { data: closed } = await service
    .from('polls')
    .select('id')
    .eq('stortinget_issue_id', issueId)
    .in('status', ['archived', 'closed'])
    .gte('updated_at', cutoff)
    .limit(1);
  return { hasBlocking: false, recentlyClosed: (closed?.length ?? 0) > 0 };
}

async function loadExternalSignalsForIssue(issueId: string): Promise<TopicExternalSignalRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('topic_external_signals')
    .select(
      'kind, external_id, title, url, source, published_at, deadline_at, related_issue_ids',
    )
    .contains('related_issue_ids', [issueId]);
  if (error) {
    console.error('[poll-threshold] load topic_external_signals', error.message);
    return [];
  }
  return (data ?? []) as TopicExternalSignalRow[];
}

async function stortingetBonuses(
  issueId: string,
): Promise<{ inTreatment: boolean; openHearing: boolean }> {
  const service = getServiceSupabase();
  const { data: issue } = await service
    .from('stortinget_issues')
    .select('ferdigbehandlet')
    .eq('id', issueId)
    .maybeSingle();

  const inTreatment = issue != null && issue.ferdigbehandlet === false;

  const { data: hearings } = await service
    .from('stortinget_hearings')
    .select('status_kind')
    .contains('related_issue_ids', [issueId]);

  const openHearing =
    hearings?.some((h) => String((h as { status_kind?: string }).status_kind) === 'open') ?? false;

  return { inTreatment, openHearing };
}

export async function evaluateResearchTopicForThreshold(
  topicId: string,
  alertsThisWeek: number,
  config: PollThresholdConfig = DEFAULT_POLL_THRESHOLD_CONFIG,
  now = new Date(),
): Promise<TopicThresholdEvalContext | null> {
  const topic = await getResearchTopicById(topicId);
  if (!topic) return null;

  const fullConfig = resolvePollThresholdConfig(config);
  const issueId = await resolveResearchTopicSuggestedIssueId(topic);
  const nowMs = now.getTime();
  const breadthSince = new Date(
    nowMs - fullConfig.breadthWindowDays * 86_400_000,
  ).toISOString();

  const [redditRows, actionRows, blocking, bonuses, debate, opinions, externalRows] =
    await Promise.all([
      loadRedditForTopic(topic),
      loadActionSources(topic.cluster_id),
      pollBlockingState(issueId, fullConfig.cooldownAfterClosedPollDays),
      stortingetBonuses(issueId),
      loadLatestDebateSummaryForTopic(topic.id),
      loadUserOpinionsInWindow(issueId, breadthSince),
      loadExternalSignalsForIssue(issueId),
    ]);

  const externalBonuses = deriveExternalThresholdBonuses(externalRows, issueId, nowMs);
  const externalForBreadth = externalSignalsInBreadthWindow(
    externalRows,
    issueId,
    nowMs,
    fullConfig.breadthWindowDays,
  );

  const signals = assembleTopicSignals({
    redditRows,
    actionRows,
    externalRows: externalForBreadth,
    opinionsInWindow: opinions,
    hasBlockingPoll: blocking.hasBlocking,
    recentlyClosedPoll: blocking.recentlyClosed,
    stortingetIssueInTreatment:
      bonuses.inTreatment || externalBonuses.stortingetCalendarLinked,
    openHearingOnIssue: bonuses.openHearing || externalBonuses.openHearing,
    nowMs,
    config: fullConfig,
    breadthWindowDays: fullConfig.breadthWindowDays,
  });

  const evaluation = evaluatePollThreshold({
    signals,
    debatePackage: debate?.metrics ?? null,
    alertsThisWeek,
    config: fullConfig,
  });

  return {
    topic,
    issueId,
    evaluation,
    debateMetrics: debate?.metrics ?? null,
  };
}