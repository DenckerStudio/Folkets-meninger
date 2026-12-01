import { claimAiSummaryWebhook, deleteAiSummary } from '@/lib/ai-summary/service';
import { isEmbeddingV2IngestConfigured } from '@/lib/embedding-v2/resolve-ingest-embed-url';
import { getServiceSupabase } from '@/lib/supabase';
import { triggerAiSummaryWebhook } from '@/lib/trigger-ai-summary-webhook';
import {
  isAiSummaryGenerationQueueEligible,
  isAiSummaryRegenerationQueueEligible,
} from '@/lib/n8n/retry-pending-eligibility';

const AI_SUMMARY_COOLDOWN_MS = 60 * 60 * 1000;
const AI_SUMMARY_PENDING_SCAN_LIMIT = 200;
const AI_SUMMARY_QUEUE_PER_RUN = 3;
const AI_SUMMARY_REGEN_SCAN_LIMIT = 50;

export type N8nRetryResult = {
  aiSummariesQueued: number;
  embeddingsQueued: boolean;
  systemPollQueued: boolean;
  embeddingsPendingIssues: number;
};

function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

function isWebhookRetryEligible(requestedAt: string | null | undefined, cutoffMs: number): boolean {
  if (requestedAt == null) return true;
  const requestedMs = Date.parse(requestedAt);
  return !Number.isFinite(requestedMs) || requestedMs < cutoffMs;
}

async function recordAiSummaryGenerationAttempt(issueId: string): Promise<void> {
  const service = getServiceSupabase();
  const { data: row, error: readError } = await service
    .from('stortinget_issues')
    .select('ai_summary_generation_attempts')
    .eq('id', issueId)
    .maybeSingle();
  if (readError || !row) {
    console.warn('[n8n-retry] Kunne ikke lese forsøkstall for sak:', issueId, readError?.message);
    return;
  }
  const attempts = Number(row.ai_summary_generation_attempts ?? 0);
  const { error: updateError } = await service
    .from('stortinget_issues')
    .update({
      ai_summary_generation_attempts: attempts + 1,
      ai_summary_last_attempt_at: new Date().toISOString(),
    })
    .eq('id', issueId);
  if (updateError) {
    console.warn('[n8n-retry] Kunne ikke øke genereringsforsøk:', issueId, updateError.message);
  }
}

async function recordAiSummaryRegenerationAttempt(issueId: string): Promise<void> {
  const service = getServiceSupabase();
  const attemptedAt = new Date().toISOString();
  const { data: row, error: readError } = await service
    .from('issue_ai_summaries')
    .select('regeneration_attempts')
    .eq('stortinget_issue_id', issueId)
    .maybeSingle();
  if (readError || !row) {
    console.warn('[n8n-retry] Kunne ikke lese regenereringsforsøk:', issueId, readError?.message);
    return;
  }
  const nextRegenAttempt = Number(row.regeneration_attempts ?? 0) + 1;

  const { data: issueRow, error: issueReadError } = await service
    .from('stortinget_issues')
    .select('ai_summary_generation_attempts')
    .eq('id', issueId)
    .maybeSingle();

  if (issueReadError || !issueRow) {
    console.warn(
      '[n8n-retry] Kunne ikke lese sakens genereringsforsøk:',
      issueId,
      issueReadError?.message,
    );
    return;
  }

  const nextIssueAttempt = Math.max(
    Number(issueRow.ai_summary_generation_attempts ?? 0) + 1,
    nextRegenAttempt,
  );

  const { error: regenUpdateError } = await service
    .from('issue_ai_summaries')
    .update({
      regeneration_attempts: nextRegenAttempt,
      regeneration_last_attempt_at: attemptedAt,
    })
    .eq('stortinget_issue_id', issueId);
  if (regenUpdateError) {
    console.warn('[n8n-retry] Kunne ikke øke regenereringsforsøk:', issueId, regenUpdateError.message);
    return;
  }

  const { error: issueUpdateError } = await service
    .from('stortinget_issues')
    .update({
      ai_summary_generation_attempts: nextIssueAttempt,
      ai_summary_last_attempt_at: attemptedAt,
    })
    .eq('id', issueId);
  if (issueUpdateError) {
    console.warn(
      '[n8n-retry] Kunne ikke speile forsøk på sak etter regenerering:',
      issueId,
      issueUpdateError.message,
    );
  }
}

export type RegenerationWebhookRetryDeps = {
  claim?: (issueId: string) => Promise<boolean>;
  recordAttempt?: (issueId: string) => Promise<void>;
  deleteSummary?: (issueId: string) => Promise<void>;
  triggerWebhook?: (issueId: string) => void;
};

/**
 * Regenerering: claim først (beholder sammendrag ved tapt claim), deretter slett + webhook.
 * deleteAiSummary fjerner issue_ai_summaries-raden og dermed regeneration_requested_at.
 * Etter slett har saken ikke sammendrag; ved feilende webhook gjenoppretter vanlig pending-sti
 * (ai_summary_requested_at + 1 t cooldown) via n8n-retry.
 */
export async function runRegenerationWebhookRetry(
  issueId: string,
  deps: RegenerationWebhookRetryDeps = {},
): Promise<boolean> {
  const claimFn = deps.claim ?? claimAiSummaryWebhook;
  const recordFn = deps.recordAttempt ?? recordAiSummaryRegenerationAttempt;
  const deleteFn = deps.deleteSummary ?? deleteAiSummary;
  const triggerFn = deps.triggerWebhook ?? triggerAiSummaryWebhook;

  if (!(await claimFn(issueId))) {
    return false;
  }

  await recordFn(issueId);
  await deleteFn(issueId);
  triggerFn(issueId);
  return true;
}

/**
 * Re-triggers n8n work that is still pending in the DB.
 * Does not generate summaries/embeddings/reels in-app — only the existing webhook path.
 * List queries never select detail_json.
 */
export async function retryPendingN8nJobs(): Promise<N8nRetryResult> {
  const result: N8nRetryResult = {
    aiSummariesQueued: 0,
    embeddingsQueued: false,
    systemPollQueued: false,
    embeddingsPendingIssues: 0,
  };

  if (!supabaseConfigured()) {
    console.warn('[n8n-retry] Supabase is not configured; skipping queue scan');
    return result;
  }

  const service = getServiceSupabase();
  const nowMs = Date.now();
  const cutoffMs = nowMs - AI_SUMMARY_COOLDOWN_MS;

  const { data: pendingIssues, error: issueError } = await service
    .from('stortinget_issues')
    .select('id, ai_summary_requested_at, ai_summary_generation_attempts, ai_summary_last_attempt_at')
    .eq('status', 'pending')
    .lt('ai_summary_generation_attempts', 5)
    .order('ai_summary_requested_at', { ascending: true, nullsFirst: true })
    .order('last_synced_at', { ascending: true })
    .limit(AI_SUMMARY_PENDING_SCAN_LIMIT);

  if (issueError) {
    console.warn('[n8n-retry] Could not list pending issues:', issueError.message);
  }

  const candidateIds = (pendingIssues ?? [])
    .map((issue) => (typeof issue?.id === 'string' ? issue.id : null))
    .filter((id): id is string => Boolean(id));

  let haveSummary = new Set<string>();
  if (candidateIds.length > 0) {
    const { data: summaryRows, error: summaryError } = await service
      .from('issue_ai_summaries')
      .select('stortinget_issue_id')
      .in('stortinget_issue_id', candidateIds);

    if (summaryError) {
      console.warn('[n8n-retry] Could not list AI summaries for candidates:', summaryError.message);
    } else {
      haveSummary = new Set(
        (summaryRows ?? [])
          .map((row) =>
            typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : null,
          )
          .filter((id): id is string => Boolean(id)),
      );
    }
  }

  for (const issue of pendingIssues ?? []) {
    if (result.aiSummariesQueued >= AI_SUMMARY_QUEUE_PER_RUN) break;
    if (!issue?.id || haveSummary.has(issue.id)) continue;
    if (
      !isAiSummaryGenerationQueueEligible(
        typeof issue.ai_summary_generation_attempts === 'number'
          ? issue.ai_summary_generation_attempts
          : null,
        typeof issue.ai_summary_last_attempt_at === 'string'
          ? issue.ai_summary_last_attempt_at
          : null,
        nowMs,
      )
    ) {
      continue;
    }
    if (!isWebhookRetryEligible(issue.ai_summary_requested_at, cutoffMs)) continue;

    if (!(await claimAiSummaryWebhook(issue.id))) {
      continue;
    }

    await recordAiSummaryGenerationAttempt(issue.id);
    triggerAiSummaryWebhook(issue.id);
    result.aiSummariesQueued += 1;
  }

  if (result.aiSummariesQueued < AI_SUMMARY_QUEUE_PER_RUN) {
    const { data: regenRows, error: regenError } = await service
      .from('issue_ai_summaries')
      .select(
        'stortinget_issue_id, regeneration_requested_at, regeneration_attempts, regeneration_last_attempt_at',
      )
      .not('regeneration_requested_at', 'is', null)
      .lt('regeneration_attempts', 5)
      .order('regeneration_requested_at', { ascending: true })
      .limit(AI_SUMMARY_REGEN_SCAN_LIMIT);

    if (regenError) {
      console.warn('[n8n-retry] Could not list regeneration queue:', regenError.message);
    } else {
      const regenIds = (regenRows ?? [])
        .map((row) =>
          typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : null,
        )
        .filter((id): id is string => Boolean(id));

      let issueRequestedAt = new Map<string, string | null>();
      if (regenIds.length > 0) {
        const { data: issueRows, error: regenIssueError } = await service
          .from('stortinget_issues')
          .select('id, ai_summary_requested_at')
          .in('id', regenIds);

        if (regenIssueError) {
          console.warn('[n8n-retry] Could not load issues for regeneration:', regenIssueError.message);
        } else {
          issueRequestedAt = new Map(
            (issueRows ?? []).map((row) => [
              String(row.id),
              typeof row.ai_summary_requested_at === 'string' ? row.ai_summary_requested_at : null,
            ]),
          );
        }
      }

      for (const row of regenRows ?? []) {
        if (result.aiSummariesQueued >= AI_SUMMARY_QUEUE_PER_RUN) break;
        const issueId =
          typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : null;
        if (!issueId) continue;

        const requestedAt = issueRequestedAt.get(issueId) ?? null;
        if (
          !isAiSummaryRegenerationQueueEligible(
            typeof row.regeneration_attempts === 'number' ? row.regeneration_attempts : null,
            typeof row.regeneration_last_attempt_at === 'string'
              ? row.regeneration_last_attempt_at
              : null,
            nowMs,
          )
        ) {
          continue;
        }
        if (!isWebhookRetryEligible(requestedAt, cutoffMs)) continue;

        if (!(await runRegenerationWebhookRetry(issueId))) {
          continue;
        }

        result.aiSummariesQueued += 1;
      }
    }
  }

  if (isEmbeddingV2IngestConfigured()) {
    const { listPendingEmbeddingV2IssueIds } = await import('@/lib/embedding-v2/pending-issues');
    const issueIds = await listPendingEmbeddingV2IssueIds(service, 50);
    result.embeddingsPendingIssues = issueIds.length;
    const firstIssueId = issueIds[0];
    if (firstIssueId) {
      const { triggerEmbeddingV2Queue } = await import('@/lib/trigger-embedding-v2-queue-core');
      result.embeddingsQueued = true;
      triggerEmbeddingV2Queue(firstIssueId);
    }
  }

  return result;
}
