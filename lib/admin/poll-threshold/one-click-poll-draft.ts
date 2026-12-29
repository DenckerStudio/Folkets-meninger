import 'server-only';

import { godkjenningHref } from '@/lib/admin/hub-routes';
import { pollThresholdBreadthGateMessage } from '@/lib/admin/poll-threshold/assert-breadth-met';
import { buildPollThresholdFactReceipt } from '@/lib/admin/poll-threshold/internal-fact-receipt';
import { buildPollThresholdOneClickDraftText } from '@/lib/admin/poll-threshold/build-poll-draft-text';
import { maybePolishPollDraftIngress } from '@/lib/admin/poll-threshold/poll-draft-wording';
import { savePollAdminDraftReceipt } from '@/lib/admin/poll-threshold/draft-receipt-store';
import { getResearchTopicByIdResult } from '@/lib/admin/research/topic-service';
import { resolveResearchTopicSuggestedIssueId } from '@/lib/admin/research/topic-sak-poll';
import {
  createOpsSakPollDraft,
  sakPollDraftOpsHttpStatus,
} from '@/lib/polls/ops/sak-poll-draft';
import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';
import { routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

const candidateGate = new Map<string, Promise<unknown>>();

async function withCandidateLock<T>(candidateId: string, fn: () => Promise<T>): Promise<T> {
  const previous = candidateGate.get(candidateId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => gate);
  candidateGate.set(candidateId, chained);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (candidateGate.get(candidateId) === chained) {
      candidateGate.delete(candidateId);
    }
  }
}

export type PollThresholdOneClickResult =
  | {
      ok: true;
      created: boolean;
      pollId: string;
      issueId: string;
      adminUrl: string;
      godkjenningUrl: string;
      message: string;
    }
  | { ok: false; status: number; error: string };

type CandidateRow = {
  id: string;
  research_topic_id: string;
  stortinget_issue_id: string | null;
  poll_draft_id: string | null;
  criteria: unknown;
};

async function linkCandidateToPoll(
  service: ReturnType<typeof getServiceSupabase>,
  candidateId: string,
  pollId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await service
    .from('poll_threshold_candidates')
    .update({ poll_draft_id: pollId, updated_at: new Date().toISOString() })
    .eq('id', candidateId);
  if (error) {
    logPostgrestError('[poll-threshold/one-click] link candidate', error);
    return { ok: false, error: 'Utkastet ble opprettet, men kandidaten kunne ikke kobles.' };
  }
  return { ok: true };
}

export async function createPollThresholdOneClickDraft(args: {
  candidateId: string;
  adminUserId: string;
}): Promise<PollThresholdOneClickResult> {
  return withCandidateLock(args.candidateId, async () => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { ok: false, status: 503, error: 'Tjenesten er ikke konfigurert.' };
    }

    const service = getServiceSupabase();
    const { data, error } = await service
      .from('poll_threshold_candidates')
      .select('id, research_topic_id, stortinget_issue_id, poll_draft_id, criteria')
      .eq('id', args.candidateId)
      .maybeSingle();

    if (error) {
      logPostgrestError('[poll-threshold/one-click] load candidate', error);
      return { ok: false, status: 500, error: 'Kunne ikke laste kandidaten.' };
    }
    if (!data) {
      return { ok: false, status: 404, error: 'Fant ikke kandidaten.' };
    }

    const row = data as CandidateRow;
    const criteria = Array.isArray(row.criteria)
      ? (row.criteria as PollThresholdCriterionResult[])
      : [];

    if (row.poll_draft_id) {
      const pollId = String(row.poll_draft_id);
      const issueId = typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : '';
      return {
        ok: true,
        created: false,
        pollId,
        issueId,
        adminUrl: issueId ? routes.adminSakPoll(issueId) : routes.adminSak,
        godkjenningUrl: godkjenningHref('avstemningsutkast', { pollId }),
        message: 'Avstemningsutkastet finnes allerede for denne kandidaten.',
      };
    }

    const breadthError = pollThresholdBreadthGateMessage(criteria);
    if (breadthError) {
      return { ok: false, status: 400, error: breadthError };
    }

    const topicId = String(row.research_topic_id);
    const loaded = await getResearchTopicByIdResult(topicId);
    if (!loaded.ok) {
      return {
        ok: false,
        status: loaded.reason === 'db_error' ? 500 : 404,
        error: 'Fant ikke research-temaet for kandidaten.',
      };
    }

    const issueId =
      (typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : null) ??
      (await resolveResearchTopicSuggestedIssueId(loaded.topic));
    if (!issueId?.trim()) {
      return {
        ok: false,
        status: 400,
        error: 'Kandidaten mangler sak å koble avstemningen til.',
      };
    }

    const built = await buildPollThresholdOneClickDraftText({
      topic: loaded.topic,
      issueId: issueId.trim(),
    });

    const polished = await maybePolishPollDraftIngress({
      neutralSummary: built.neutralSummary,
      ingressOnly: built.ingressOnly,
    });
    const runId = `poll_threshold_candidate:${row.id}`;
    const nowIso = new Date().toISOString();
    const factReceipt = buildPollThresholdFactReceipt({
      candidateId: row.id,
      researchTopicId: topicId,
      issueId: issueId.trim(),
      deterministic: {
        for_count: built.forSide.lines.length,
        against_count: built.againstSide.lines.length,
        for_missing: built.forSide.missingMessage != null,
        against_missing: built.againstSide.missingMessage != null,
      },
      sources: built.factSources,
      ai: { ingressPolished: polished.aiUsed, aiUsed: polished.aiUsed },
      generatedAt: nowIso,
    });

    const ops = await createOpsSakPollDraft({
      research_topic_id: topicId,
      issue_id: issueId.trim(),
      title: built.title,
      neutral_summary: polished.text,
      source_urls: built.sourceUrls.map((source) => ({
        label: source.label ?? 'Kilde',
        url: source.url,
      })),
      run_id: runId,
    });

    if (!ops.ok) {
      if (ops.error_code === 'poll_exists' && ops.poll_id) {
        const receiptSaved = await savePollAdminDraftReceipt({
          pollId: ops.poll_id,
          candidateId: row.id,
          receipt: factReceipt,
        });
        if (!receiptSaved.ok) {
          return { ok: false, status: 500, error: receiptSaved.error };
        }
        const linked = await linkCandidateToPoll(service, row.id, ops.poll_id);
        if (!linked.ok) {
          return { ok: false, status: 500, error: linked.error };
        }
        return {
          ok: true,
          created: false,
          pollId: ops.poll_id,
          issueId: issueId.trim(),
          adminUrl: routes.adminSakPoll(issueId.trim()),
          godkjenningUrl: godkjenningHref('avstemningsutkast', { pollId: ops.poll_id }),
          message: ops.message,
        };
      }
      return { ok: false, status: sakPollDraftOpsHttpStatus(ops), error: ops.message };
    }

    const receiptSaved = await savePollAdminDraftReceipt({
      pollId: ops.poll_id,
      candidateId: row.id,
      receipt: factReceipt,
    });
    if (!receiptSaved.ok) {
      return { ok: false, status: 500, error: receiptSaved.error };
    }

    const linked = await linkCandidateToPoll(service, row.id, ops.poll_id);
    if (!linked.ok) {
      return { ok: false, status: 500, error: linked.error };
    }

    if (ops.created) {
      const { error: metaError } = await service
        .from('polls')
        .update({
          generation_metadata: {
            origin: 'poll_threshold_one_click',
            research_topic_id: topicId,
            poll_threshold_candidate_id: row.id,
            run_id: runId,
            for_argument_count: built.forSide.lines.length,
            against_argument_count: built.againstSide.lines.length,
          },
        })
        .eq('id', ops.poll_id);

      if (metaError) {
        logPostgrestError('[poll-threshold/one-click] poll metadata', metaError);
        return {
          ok: false,
          status: 500,
          error: 'Utkastet ble opprettet, men metadata kunne ikke oppdateres.',
        };
      }
    }

    return {
      ok: true,
      created: ops.created,
      pollId: ops.poll_id,
      issueId: ops.issue_id,
      adminUrl: routes.adminSakPoll(ops.issue_id),
      godkjenningUrl: godkjenningHref('avstemningsutkast', { pollId: ops.poll_id }),
      message: ops.created
        ? 'Avstemningsutkast opprettet. Gå til godkjenning før publisering.'
        : 'Avstemningsutkastet fantes allerede — ingen ny rad ble laget.',
    };
  });
}