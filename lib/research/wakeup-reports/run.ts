import {
  resolveWakeupReportConfig,
  type WakeupReportConfig,
} from '@/lib/research/wakeup-reports/config';
import { evaluateResearchTopicForWakeup } from '@/lib/research/wakeup-reports/evaluate-topic';
import { buildWakeupReportRequestId } from '@/lib/research/wakeup-reports/request-id';
import { postWakeupReportWebhook } from '@/lib/research/wakeup-reports/webhook';
import { checkResearchTopicFreshness } from '@/lib/freshness/gate';
import { wakeupPassesResearchException } from '@/lib/freshness/research-exception';
import { getServiceSupabase } from '@/lib/supabase';

export type WakeupReportRunResult = {
  topicsChecked: number;
  webhooksTriggered: number;
  skippedAlreadyDispatched: number;
  skippedNotEligible: number;
  skippedStale: number;
};

async function loadDispatchedRequestIds(requestIds: string[]): Promise<Set<string>> {
  if (requestIds.length === 0) return new Set();
  const service = getServiceSupabase();
  const { data } = await service
    .from('wakeup_report_drafts')
    .select('request_id')
    .in('request_id', requestIds)
    .not('webhook_dispatched_at', 'is', null);
  return new Set((data ?? []).map((row) => String(row.request_id)));
}

async function markWebhookDispatched(input: {
  requestId: string;
  researchTopicId: string;
  tema: string;
  periodStart: string | null;
  periodEnd: string | null;
  seriousnessScore: number;
}): Promise<void> {
  const service = getServiceSupabase();
  const now = new Date().toISOString();
  const { error } = await service.from('wakeup_report_drafts').upsert(
    {
      request_id: input.requestId,
      research_topic_id: input.researchTopicId,
      review_status: 'draft',
      published: false,
      tema: input.tema,
      seriousness_score: input.seriousnessScore,
      period_start: input.periodStart,
      period_end: input.periodEnd,
      webhook_dispatched_at: now,
      updated_at: now,
    },
    { onConflict: 'request_id' },
  );
  if (error) throw error;
}

export async function runWakeupReportCheck(args?: {
  config?: Partial<WakeupReportConfig>;
  topicLimit?: number;
}): Promise<WakeupReportRunResult> {
  const config = resolveWakeupReportConfig(args?.config);
  const limit = Math.min(Math.max(args?.topicLimit ?? 50, 1), 200);
  const empty: WakeupReportRunResult = {
    topicsChecked: 0,
    webhooksTriggered: 0,
    skippedAlreadyDispatched: 0,
    skippedNotEligible: 0,
    skippedStale: 0,
  };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return empty;

  const service = getServiceSupabase();
  const now = new Date();

  const { data: topics } = await service
    .from('research_topics')
    .select('id, title')
    .eq('status', 'done')
    .order('updated_at', { ascending: false })
    .limit(limit);

  const topicRows = topics ?? [];
  if (topicRows.length === 0) return empty;

  const requestIds = topicRows.map((t) =>
    buildWakeupReportRequestId({
      researchTopicId: String(t.id),
      now,
      windowDays: config.idempotencyWindowDays,
    }),
  );
  const dispatched = await loadDispatchedRequestIds(requestIds);

  let webhooksTriggered = 0;
  let skippedAlreadyDispatched = 0;
  let skippedNotEligible = 0;
  let skippedStale = 0;

  for (const topic of topicRows) {
    const topicId = String(topic.id);
    const requestId = buildWakeupReportRequestId({
      researchTopicId: topicId,
      now,
      windowDays: config.idempotencyWindowDays,
    });
    const alreadyDispatched = dispatched.has(requestId);

    const ctx = await evaluateResearchTopicForWakeup(topicId, alreadyDispatched, config);
    if (!ctx) continue;

    if (!ctx.evaluation.eligibleForWebhook) {
      if (alreadyDispatched) skippedAlreadyDispatched += 1;
      else skippedNotEligible += 1;
      continue;
    }

    if (ctx.evaluation.agreement.status !== 'pass') {
      skippedNotEligible += 1;
      continue;
    }

    const freshness = await checkResearchTopicFreshness({
      scope: 'wakeup_report',
      topic: ctx.topic,
      issueId: ctx.issueId,
      passes_research_threshold: wakeupPassesResearchException(ctx.evaluation),
      now,
    });
    if (!freshness.allowed) {
      skippedStale += 1;
      continue;
    }

    const tema = ctx.topic.title?.trim() || `Tema ${topicId.slice(0, 8)}`;
    const engagement = ctx.evaluation.engagement ?? 0;

    const payload = {
      request_id: requestId,
      tema_id: topicId,
      tema,
      signal_ids: ctx.signalIds,
      andel_per_standpunkt: ctx.evaluation.agreement.andelPerStandpunkt,
      antall_kommentarer: ctx.antallKommentarer,
      engasjement: engagement,
    };

    const sent = await postWakeupReportWebhook(payload);
    if (!sent) {
      continue;
    }

    await markWebhookDispatched({
      requestId,
      researchTopicId: topicId,
      tema,
      periodStart: ctx.periodStart,
      periodEnd: ctx.periodEnd,
      seriousnessScore: ctx.evaluation.seriousnessScore,
    });

    webhooksTriggered += 1;
    dispatched.add(requestId);
  }

  return {
    topicsChecked: topicRows.length,
    webhooksTriggered,
    skippedAlreadyDispatched,
    skippedNotEligible,
    skippedStale,
  };
}