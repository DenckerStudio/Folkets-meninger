import { getResearchTopicById } from '@/lib/admin/research/topic-service';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { resolveResearchTopicSuggestedIssueId } from '@/lib/admin/research/topic-sak-poll';
import { loadLatestDebateSummaryForTopic } from '@/lib/research/debate-summaries/latest-for-topic';
import {
  aggregateResearchTopicSeriousnessScore,
  researchSeriousnessFromSignalFields,
} from '@/lib/research/seriousness-score';
import {
  DEFAULT_WAKEUP_REPORT_CONFIG,
  resolveWakeupReportConfig,
  type WakeupReportConfig,
} from '@/lib/research/wakeup-reports/config';
import { evaluateWakeupReport } from '@/lib/research/wakeup-reports/evaluate';
import type { WakeupReportEvaluation } from '@/lib/research/wakeup-reports/types';
import type { RedditSignalRow } from '@/lib/polls/threshold/signals';
import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';
import { getServiceSupabase } from '@/lib/supabase';

export type TopicWakeupEvalContext = {
  topic: ResearchTopicRow;
  issueId: string;
  evaluation: WakeupReportEvaluation;
  debateMetrics: ParsedDebatePackageMetrics | null;
  debateEngasjement: number | null;
  signalIds: string[];
  antallKommentarer: number;
  periodStart: string | null;
  periodEnd: string | null;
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

async function pollBlockingState(
  issueId: string,
): Promise<{ hasBlocking: boolean; openHearing: boolean; inTreatment: boolean }> {
  const service = getServiceSupabase();
  const { data: blockingId } = await service.rpc('n8n_blocking_poll_id', {
    p_issue_id: issueId,
  });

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

  return {
    hasBlocking: Boolean(blockingId),
    openHearing,
    inTreatment,
  };
}

function parseContention(raw: number | string | null): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw == null) return 0;
  const n = Number.parseFloat(String(raw));
  return Number.isFinite(n) ? n : 0;
}

export async function evaluateResearchTopicForWakeup(
  topicId: string,
  alreadyDispatched: boolean,
  config: WakeupReportConfig = DEFAULT_WAKEUP_REPORT_CONFIG,
): Promise<TopicWakeupEvalContext | null> {
  const topic = await getResearchTopicById(topicId);
  if (!topic) return null;

  const fullConfig = resolveWakeupReportConfig(config);
  const issueId = await resolveResearchTopicSuggestedIssueId(topic);

  const [redditRows, blocking, debate] = await Promise.all([
    loadRedditForTopic(topic),
    pollBlockingState(issueId),
    loadLatestDebateSummaryForTopic(topic.id),
  ]);

  const seriousnessScores = redditRows.map((row) =>
    researchSeriousnessFromSignalFields(
      row.score,
      parseContention(row.contention),
      row.ai_relevance,
    ),
  );
  const seriousnessScore = aggregateResearchTopicSeriousnessScore(seriousnessScores);

  const maxRedditComments = redditRows.reduce((max, r) => Math.max(max, r.num_comments ?? 0), 0);
  const maxRedditScore = redditRows.reduce((max, r) => Math.max(max, r.score ?? 0), 0);
  const signalIds = redditRows.map((r) => String(r.id)).slice(0, fullConfig.maxSignalIds);

  const antallKommentarer =
    debate?.metrics.analyzedCommentCount ??
    maxRedditComments;

  const evaluation = evaluateWakeupReport({
    debatePackage: debate?.metrics ?? null,
    packageEngasjement: debate?.engasjement ?? null,
    coverage: {
      hasBlockingPoll: blocking.hasBlocking,
      openHearingOnIssue: blocking.openHearing,
      stortingetIssueInTreatment: blocking.inTreatment,
    },
    maxRedditComments,
    maxRedditScore,
    seriousnessScore,
    alreadyDispatched,
    config: fullConfig,
  });

  return {
    topic,
    issueId,
    evaluation,
    debateMetrics: debate?.metrics ?? null,
    debateEngasjement: debate?.engasjement ?? null,
    signalIds,
    antallKommentarer: typeof antallKommentarer === 'number' ? antallKommentarer : 0,
    periodStart: debate?.periodStart ?? null,
    periodEnd: debate?.periodEnd ?? null,
  };
}