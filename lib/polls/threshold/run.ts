import { listAppAdmins } from '@/lib/admin/roles';
import { routes } from '@/lib/routes';
import { dispatchNotification } from '@/lib/notifications';
import {
  resolvePollThresholdConfig,
  type PollThresholdConfig,
} from '@/lib/polls/threshold/config';
import { buildPollThresholdDraftText } from '@/lib/polls/threshold/draft';
import { evaluateResearchTopicForThreshold } from '@/lib/polls/threshold/evaluate-topic';
import { isoWeekStartUtc } from '@/lib/polls/threshold/signals';
import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';
import { checkResearchTopicFreshness } from '@/lib/freshness/gate';
import { pollThresholdPassesResearchException } from '@/lib/freshness/research-exception';
import { getServiceSupabase } from '@/lib/supabase';

export const POLL_THRESHOLD_ALERT_TYPE = 'poll_threshold_candidate';

export type PollThresholdRunResult = {
  topicsChecked: number;
  candidatesUpserted: number;
  alertsSent: number;
  draftsCreated: number;
  skippedCap: number;
  skippedStale: number;
};

async function countAlertsThisWeek(weekStart: string): Promise<number> {
  const service = getServiceSupabase();
  const { count } = await service
    .from('poll_threshold_alerts')
    .select('id', { count: 'exact', head: true })
    .eq('week_start', weekStart);
  return count ?? 0;
}

async function upsertCandidate(input: {
  researchTopicId: string;
  titleSnapshot: string | null;
  issueId: string;
  criteria: PollThresholdCriterionResult[];
  weightedScore: number;
  visible: boolean;
  eligible: boolean;
  pollDraftId: string | null;
  alertedAt: string | null;
}): Promise<string> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('poll_threshold_candidates')
    .upsert(
      {
        research_topic_id: input.researchTopicId,
        title_snapshot: input.titleSnapshot,
        stortinget_issue_id: input.issueId,
        criteria: input.criteria,
        weighted_score: input.weightedScore,
        visible: input.visible,
        eligible: input.eligible,
        poll_draft_id: input.pollDraftId,
        alerted_at: input.alertedAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'research_topic_id' },
    )
    .select('id')
    .single();
  if (error) throw error;
  return String(data.id);
}

async function createStortingetPollDraft(input: {
  issueId: string;
  title: string;
  neutralSummary: string;
  sourceUrls: unknown;
  researchTopicId: string;
}): Promise<string> {
  const service = getServiceSupabase();
  const { data: existing } = await service.rpc('n8n_blocking_poll_id', {
    p_issue_id: input.issueId,
  });
  if (existing) {
    return String(existing);
  }

  await service.from('stortinget_issues').upsert({
    id: input.issueId,
    title: input.title,
    summary: input.neutralSummary,
    last_synced_at: new Date().toISOString(),
  });

  const { data, error } = await service
    .from('polls')
    .insert({
      track: 'stortinget',
      status: 'draft',
      title: input.title,
      neutral_summary: input.neutralSummary,
      source_urls: input.sourceUrls,
      stortinget_issue_id: input.issueId,
      generation_metadata: {
        origin: 'poll_threshold',
        research_topic_id: input.researchTopicId,
      },
    })
    .select('id')
    .single();
  if (error) throw error;
  return String(data.id);
}

async function notifyAdmins(input: {
  topicId: string;
  title: string;
  origin?: string;
}): Promise<void> {
  const admins = await listAppAdmins();
  const url = `${routes.adminPollThresholdCandidates}?topic=${encodeURIComponent(input.topicId)}`;
  for (const admin of admins) {
    await dispatchNotification({
      userId: admin.userId,
      type: POLL_THRESHOLD_ALERT_TYPE,
      channel: 'labels',
      title: 'Terskel for avstemning er nådd',
      body: `Temaet «${input.title}» har nådd terskelen. Et utkast venter i admin-huben.`,
      url,
      origin: input.origin,
      delivery: 'in_app_only',
      data: { researchTopicId: input.topicId },
    });
  }
}

export async function runPollThresholdCheck(args?: {
  config?: Partial<PollThresholdConfig>;
  topicLimit?: number;
  origin?: string;
}): Promise<PollThresholdRunResult> {
  const config = resolvePollThresholdConfig(args?.config);
  const limit = Math.min(Math.max(args?.topicLimit ?? 50, 1), 200);
  const empty: PollThresholdRunResult = {
    topicsChecked: 0,
    candidatesUpserted: 0,
    alertsSent: 0,
    draftsCreated: 0,
    skippedCap: 0,
    skippedStale: 0,
  };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return empty;

  const service = getServiceSupabase();
  const now = new Date();
  const weekStart = isoWeekStartUtc(now);
  let alertsThisWeek = await countAlertsThisWeek(weekStart);

  const { data: topics } = await service
    .from('research_topics')
    .select('id')
    .eq('status', 'done')
    .order('updated_at', { ascending: false })
    .limit(limit);

  const topicIds = (topics ?? []).map((t) => String(t.id));
  if (topicIds.length === 0) return empty;

  const evaluations: Awaited<ReturnType<typeof evaluateResearchTopicForThreshold>>[] = [];
  for (const topicId of topicIds) {
    const ctx = await evaluateResearchTopicForThreshold(topicId, alertsThisWeek, config, now);
    if (ctx) evaluations.push(ctx);
  }

  const existingAlerted = new Map<string, { poll_draft_id: string | null; alerted_at: string | null }>();
  const { data: existingRows } = await service
    .from('poll_threshold_candidates')
    .select('research_topic_id, poll_draft_id, alerted_at')
    .in('research_topic_id', topicIds);
  for (const row of existingRows ?? []) {
    existingAlerted.set(String(row.research_topic_id), {
      poll_draft_id: row.poll_draft_id != null ? String(row.poll_draft_id) : null,
      alerted_at: row.alerted_at != null ? String(row.alerted_at) : null,
    });
  }

  let candidatesUpserted = 0;
  for (const ctx of evaluations) {
    if (!ctx) continue;
    const prior = existingAlerted.get(ctx.topic.id);
    await upsertCandidate({
      researchTopicId: ctx.topic.id,
      titleSnapshot: ctx.topic.title,
      issueId: ctx.issueId,
      criteria: ctx.evaluation.criteria,
      weightedScore: ctx.evaluation.weightedScore,
      visible: ctx.evaluation.showAsCandidate,
      eligible: ctx.evaluation.eligibleForAlert,
      pollDraftId: prior?.poll_draft_id ?? null,
      alertedAt: prior?.alerted_at ?? null,
    });
    if (ctx.evaluation.showAsCandidate) candidatesUpserted += 1;
  }

  const alertQueue = evaluations
    .filter((ctx): ctx is NonNullable<typeof ctx> => ctx != null)
    .filter((ctx) => ctx.evaluation.eligibleForAlert)
    .filter((ctx) => !existingAlerted.get(ctx.topic.id)?.alerted_at)
    .sort((a, b) => b.evaluation.weightedScore - a.evaluation.weightedScore);

  let alertsSent = 0;
  let draftsCreated = 0;
  let skippedStale = 0;

  for (const ctx of alertQueue) {
    if (alertsThisWeek >= config.maxAlertsPerWeek) break;

    const freshness = await checkResearchTopicFreshness({
      scope: 'poll_threshold',
      topic: ctx.topic,
      issueId: ctx.issueId,
      passes_research_threshold: pollThresholdPassesResearchException(ctx.evaluation),
      now,
    });
    if (!freshness.allowed) {
      skippedStale += 1;
      continue;
    }

    const draftText = buildPollThresholdDraftText({
      topic: ctx.topic,
      debate: ctx.debateMetrics,
      issueId: ctx.issueId,
    });

    const pollDraftId = await createStortingetPollDraft({
      issueId: ctx.issueId,
      title: draftText.title,
      neutralSummary: draftText.neutralSummary,
      sourceUrls: draftText.sourceUrls,
      researchTopicId: ctx.topic.id,
    });

    const alertedAt = now.toISOString();
    const candidateId = await upsertCandidate({
      researchTopicId: ctx.topic.id,
      titleSnapshot: ctx.topic.title,
      issueId: ctx.issueId,
      criteria: ctx.evaluation.criteria,
      weightedScore: ctx.evaluation.weightedScore,
      visible: true,
      eligible: true,
      pollDraftId,
      alertedAt,
    });

    await service.from('poll_threshold_alerts').insert({
      research_topic_id: ctx.topic.id,
      candidate_id: candidateId,
      poll_draft_id: pollDraftId,
      week_start: weekStart,
      alerted_at: alertedAt,
    });

    const publicTitle = ctx.topic.title?.trim() || draftText.title;
    await notifyAdmins({ topicId: ctx.topic.id, title: publicTitle, origin: args?.origin });

    alertsThisWeek += 1;
    alertsSent += 1;
    draftsCreated += 1;
  }

  return {
    topicsChecked: topicIds.length,
    candidatesUpserted,
    alertsSent,
    draftsCreated,
    skippedCap: alertsThisWeek >= config.maxAlertsPerWeek ? 1 : 0,
    skippedStale,
  };
}