import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import { resolveFreshnessConfig, type FreshnessConfig } from '@/lib/freshness/config';
import type { FreshnessDecisionFacts } from '@/lib/freshness/types';
import { parseActivityIso } from '@/lib/freshness/time';
import { parseSaksgangEventDate } from '@/lib/sak/saksgang-steps';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { getServiceSupabase } from '@/lib/supabase';

function maxIso(dates: Array<string | null | undefined>): string | null {
  let bestMs = -1;
  let bestIso: string | null = null;
  for (const raw of dates) {
    if (raw == null) continue;
    const ms = parseActivityIso(raw);
    if (ms == null || ms <= bestMs) continue;
    bestMs = ms;
    bestIso = raw;
  }
  return bestIso;
}

function voteringMsFromDetail(detail: StortingetSakDetail | null | undefined): number | null {
  const steps = detail?.saksgang?.saksgang_steg_liste ?? [];
  let best = -1;
  for (const step of steps) {
    for (const raw of step.saksgang_hendelse_liste ?? []) {
      if (raw.id !== 'VOT') continue;
      const date = parseSaksgangEventDate(raw.dato);
      if (!date) continue;
      best = Math.max(best, date.getTime());
    }
  }
  return best > 0 ? best : null;
}

async function loadIssueRow(issueId: string) {
  const service = getServiceSupabase();
  const { data } = await service
    .from('stortinget_issues')
    .select('id, category, last_updated_at, last_synced_at, detail_json')
    .eq('id', issueId)
    .maybeSingle();
  return data;
}

async function loadTopicDebateUpdatedAt(topicId: string): Promise<string | null> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('debate_summary_packages')
    .select('updated_at')
    .eq('research_topic_id', topicId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return typeof data?.updated_at === 'string' ? data.updated_at : null;
}

async function loadLatestOpinionAt(issueId: string): Promise<string | null> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('citizen_opinions')
    .select('created_at')
    .eq('stortinget_issue_id', issueId)
    .eq('author_kind', 'user')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return typeof data?.created_at === 'string' ? data.created_at : null;
}

async function loadRedditLastSeen(topic: ResearchTopicRow): Promise<string | null> {
  const service = getServiceSupabase();
  if (topic.source_kind === 'reddit' && topic.reddit_signal_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('last_seen_at')
      .eq('id', topic.reddit_signal_id)
      .maybeSingle();
    return typeof data?.last_seen_at === 'string' ? data.last_seen_at : null;
  }
  if (topic.source_kind === 'cluster' && topic.cluster_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('last_seen_at')
      .order('last_seen_at', { ascending: false })
      .eq('cluster_id', topic.cluster_id)
      .limit(1)
      .maybeSingle();
    return typeof data?.last_seen_at === 'string' ? data.last_seen_at : null;
  }
  return null;
}

async function loadExternalSignalActivity(issueId: string): Promise<string | null> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('topic_external_signals')
    .select('published_at, deadline_at')
    .contains('related_issue_ids', [issueId]);
  const dates: string[] = [];
  for (const row of data ?? []) {
    if (typeof row.published_at === 'string') dates.push(row.published_at);
    if (typeof row.deadline_at === 'string') dates.push(row.deadline_at);
  }
  return maxIso(dates);
}

async function loadHearingActivityOnIssue(issueId: string): Promise<string | null> {
  const service = getServiceSupabase();
  const { data } = await service
    .from('stortinget_hearings')
    .select('updated_at, innspillsfrist, start_dato, created_at')
    .contains('related_issue_ids', [issueId]);
  const dates: string[] = [];
  for (const row of data ?? []) {
    if (typeof row.updated_at === 'string') dates.push(row.updated_at);
    if (typeof row.innspillsfrist === 'string') dates.push(row.innspillsfrist);
    if (typeof row.start_dato === 'string') dates.push(row.start_dato);
    if (typeof row.created_at === 'string') dates.push(row.created_at);
  }
  return maxIso(dates);
}

async function loadLastActivityForIssue(
  issueId: string,
  topic: ResearchTopicRow,
): Promise<string> {
  const [issue, debateAt, opinionAt, redditAt, externalAt, hearingAt] = await Promise.all([
    loadIssueRow(issueId),
    loadTopicDebateUpdatedAt(topic.id),
    loadLatestOpinionAt(issueId),
    loadRedditLastSeen(topic),
    loadExternalSignalActivity(issueId),
    loadHearingActivityOnIssue(issueId),
  ]);

  const detail =
    issue?.detail_json && typeof issue.detail_json === 'object'
      ? (issue.detail_json as StortingetSakDetail)
      : null;
  const voteringMs = voteringMsFromDetail(detail);
  const voteringIso = voteringMs != null ? new Date(voteringMs).toISOString() : null;

  const fallback = topic.updated_at ?? topic.created_at ?? new Date(0).toISOString();
  return (
    maxIso([
      issue?.last_updated_at,
      issue?.last_synced_at,
      debateAt,
      opinionAt,
      redditAt,
      externalAt,
      hearingAt,
      voteringIso,
      topic.updated_at,
      topic.finished_at,
    ]) ?? fallback
  );
}

async function loadRelatedNewItemAt(input: {
  issueId: string;
  topicId: string;
  category: string | null;
  clusterId: string | null;
  recentDays: number;
  now: Date;
}): Promise<string | null> {
  const service = getServiceSupabase();
  const cutoffMs = input.now.getTime() - input.recentDays * 86_400_000;
  const cutoffIso = new Date(cutoffMs).toISOString();
  const candidates: string[] = [];

  const category = input.category?.trim() || null;
  if (category) {
    const { data: sameCategoryIssues } = await service
      .from('stortinget_issues')
      .select('id, last_updated_at, detail_json')
      .eq('category', category)
      .neq('id', input.issueId)
      .gte('last_updated_at', cutoffIso)
      .limit(40);
    for (const row of sameCategoryIssues ?? []) {
      if (typeof row.last_updated_at === 'string') candidates.push(row.last_updated_at);
      const detail =
        row.detail_json && typeof row.detail_json === 'object'
          ? (row.detail_json as StortingetSakDetail)
          : null;
      const votMs = voteringMsFromDetail(detail);
      if (votMs != null && votMs >= cutoffMs) {
        candidates.push(new Date(votMs).toISOString());
      }
    }
  }

  if (input.clusterId) {
    const { data: clusterTopics } = await service
      .from('research_topics')
      .select('updated_at')
      .eq('cluster_id', input.clusterId)
      .neq('id', input.topicId)
      .gte('updated_at', cutoffIso)
      .limit(20);
    for (const row of clusterTopics ?? []) {
      if (typeof row.updated_at === 'string') candidates.push(row.updated_at);
    }
  }

  const { data: hearingRows } = await service
    .from('stortinget_hearings')
    .select('updated_at, innspillsfrist, start_dato, created_at')
    .contains('related_issue_ids', [input.issueId])
    .gte('updated_at', cutoffIso)
    .limit(30);
  for (const row of hearingRows ?? []) {
    for (const key of ['updated_at', 'innspillsfrist', 'start_dato', 'created_at'] as const) {
      const val = row[key];
      if (typeof val === 'string' && Date.parse(val) >= cutoffMs) candidates.push(val);
    }
  }

  const { data: signalRows } = await service
    .from('topic_external_signals')
    .select('published_at, related_issue_ids')
    .gte('published_at', cutoffIso)
    .limit(80);
  for (const row of signalRows ?? []) {
    const ids = Array.isArray(row.related_issue_ids)
      ? row.related_issue_ids.map((id) => String(id))
      : [];
    const touchesIssue = ids.includes(input.issueId);
    const touchesCategoryPeer =
      category != null &&
      ids.some((id) => id !== input.issueId);
    if (touchesIssue || touchesCategoryPeer) {
      if (typeof row.published_at === 'string') candidates.push(row.published_at);
    }
  }

  return maxIso(candidates);
}

export type LoadedTopicFreshnessFacts = FreshnessDecisionFacts & {
  kind: 'topic';
  id: string;
};

export async function loadFreshnessFactsForResearchTopic(
  topic: ResearchTopicRow,
  issueId: string,
  options?: {
    passes_research_threshold?: boolean;
    config?: Partial<FreshnessConfig>;
    now?: Date;
  },
): Promise<LoadedTopicFreshnessFacts> {
  const config = resolveFreshnessConfig(options?.config);
  const now = options?.now ?? new Date();

  const issue = await loadIssueRow(issueId);
  const category =
    typeof issue?.category === 'string' && issue.category.trim() ? issue.category.trim() : null;

  const [last_activity_at, related_new_item_at, latest_opinion_at] = await Promise.all([
    loadLastActivityForIssue(issueId, topic),
    loadRelatedNewItemAt({
      issueId,
      topicId: topic.id,
      category,
      clusterId: topic.cluster_id,
      recentDays: config.recentDays,
      now,
    }),
    loadLatestOpinionAt(issueId),
  ]);

  return {
    kind: 'topic',
    id: topic.id,
    last_activity_at,
    related_new_item_at,
    latest_opinion_at,
    passes_research_threshold: options?.passes_research_threshold,
  };
}