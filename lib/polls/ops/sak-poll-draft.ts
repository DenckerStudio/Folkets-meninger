import { z } from 'zod';
import { resolveResearchTopicSuggestedIssueId } from '@/lib/admin/research/topic-sak-poll';
import {
  buildResearchTopicNeutralSummary,
  buildResearchTopicPollSourceUrls,
  buildResearchTopicPublicTitle,
} from '@/lib/admin/research/topic-sak-poll';
import { getResearchTopicByIdResult } from '@/lib/admin/research/topic-service';
import { validateResearchTopicSakPollIngress } from '@/lib/admin/research/topic-sak-poll-client';
import { validateResearchTopicPublicString } from '@/lib/research-topics/public-strings';
import {
  STORTINGET_POLL_NEUTRAL_SUMMARY_MAX,
  STORTINGET_POLL_TITLE_MAX,
} from '@/lib/polls/stortinget-poll-admin';
import type { PollSourceUrl } from '@/lib/polls/types';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

const TOPIC_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const pollSourceUrlSchema = z
  .object({
    label: z.string().trim().min(1).max(200),
    url: z
      .string()
      .trim()
      .url()
      .max(4000)
      .refine((value) => value.startsWith('https://'), 'url må bruke https'),
  })
  .strict();

const sakPollDraftBodySchema = z
  .object({
    research_topic_id: z.string().trim().regex(TOPIC_ID_RE, 'Ugyldig research_topic_id').optional(),
    topic_id: z.string().trim().regex(TOPIC_ID_RE).optional(),
    issue_id: z.string().trim().min(1).max(64).optional(),
    title: z.string().trim().min(5).max(STORTINGET_POLL_TITLE_MAX).optional(),
    neutral_summary: z.string().trim().min(20).max(STORTINGET_POLL_NEUTRAL_SUMMARY_MAX),
    question: z.string().trim().min(5).max(STORTINGET_POLL_TITLE_MAX).optional(),
    source_urls: z.array(pollSourceUrlSchema).max(12).optional(),
    run_id: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const topicId = value.research_topic_id?.trim() || value.topic_id?.trim();
    if (!topicId || !TOPIC_ID_RE.test(topicId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'research_topic_id eller topic_id er påkrevd',
        path: ['research_topic_id'],
      });
    }
    const heading = value.question?.trim() || value.title?.trim();
    if (!heading) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'title eller question er påkrevd',
        path: ['title'],
      });
    }
  })
  .transform((value) => ({
    research_topic_id: (value.research_topic_id?.trim() || value.topic_id?.trim())!,
    issue_id: value.issue_id,
    title: (value.question?.trim() || value.title?.trim())!,
    neutral_summary: value.neutral_summary,
    source_urls: value.source_urls,
    run_id: value.run_id,
  }));

export type SakPollDraftOpsInput = z.infer<typeof sakPollDraftBodySchema>;

export type SakPollDraftOpsResult =
  | {
      ok: true;
      poll_id: string;
      issue_id: string;
      created: boolean;
      research_topic_id: string;
    }
  | {
      ok: false;
      error_code:
        | 'invalid_input'
        | 'topic_not_found'
        | 'issue_required'
        | 'poll_exists'
        | 'db_error';
      poll_id?: string;
      message: string;
    };

export function parseSakPollDraftOpsBody(
  body: unknown,
): { ok: true; input: SakPollDraftOpsInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Ugyldig body' };
  }
  const record = { ...(body as Record<string, unknown>) };
  if (
    record.research_topic_id == null &&
    typeof record.topic_id === 'string' &&
    record.topic_id.trim()
  ) {
    record.research_topic_id = record.topic_id.trim();
  }
  const parsed = sakPollDraftBodySchema.safeParse(record);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

function mapOpsFailure(
  error_code: Exclude<SakPollDraftOpsResult, { ok: true }>['error_code'],
  poll_id?: string,
): SakPollDraftOpsResult {
  const messages: Record<typeof error_code, string> = {
    invalid_input: 'Ugyldig eller ufullstendig input for sak-avstemning.',
    topic_not_found: 'Fant ikke research-temaet.',
    issue_required: 'Kunne ikke finne sak å koble avstemningen til.',
    poll_exists: 'Det finnes allerede et blokkerende avstemningsutkast for saken.',
    db_error: 'Kunne ikke lagre avstemningsutkastet.',
  };
  return {
    ok: false,
    error_code,
    ...(poll_id ? { poll_id } : {}),
    message: messages[error_code],
  };
}

export function sakPollDraftOpsHttpStatus(result: SakPollDraftOpsResult): number {
  if (result.ok) return result.created ? 201 : 200;
  switch (result.error_code) {
    case 'topic_not_found':
      return 404;
    case 'poll_exists':
      return 409;
    case 'db_error':
      return 500;
    default:
      return 400;
  }
}

export async function createOpsSakPollDraft(
  input: SakPollDraftOpsInput,
): Promise<SakPollDraftOpsResult> {
  const titleError = validateResearchTopicPublicString(input.title);
  if (titleError) return mapOpsFailure('invalid_input');
  const summaryError = validateResearchTopicPublicString(input.neutral_summary);
  if (summaryError) return mapOpsFailure('invalid_input');
  const ingressError = validateResearchTopicSakPollIngress(input.neutral_summary);
  if (ingressError) return mapOpsFailure('invalid_input');

  let sourceUrls: PollSourceUrl[] = input.source_urls ?? [];
  for (const source of sourceUrls) {
    if (source.label) {
      const labelError = validateResearchTopicPublicString(source.label);
      if (labelError) return mapOpsFailure('invalid_input');
    }
    const urlError = validateResearchTopicPublicString(source.url);
    if (urlError) return mapOpsFailure('invalid_input');
  }

  const loaded = await getResearchTopicByIdResult(input.research_topic_id);
  if (!loaded.ok) {
    return mapOpsFailure(loaded.reason === 'db_error' ? 'db_error' : 'topic_not_found');
  }

  const topic = loaded.topic;
  const issueId =
    input.issue_id?.trim() || (await resolveResearchTopicSuggestedIssueId(topic));
  if (!issueId?.trim()) {
    return mapOpsFailure('issue_required');
  }

  if (sourceUrls.length === 0) {
    sourceUrls = buildResearchTopicPollSourceUrls(issueId, topic.output);
  }

  const service = getServiceSupabase();
  const { data: blockingId, error: blockError } = await service.rpc('n8n_blocking_poll_id', {
    p_issue_id: issueId,
  });
  if (blockError) {
    logPostgrestError('[ops/sak-poll-draft] n8n_blocking_poll_id', blockError);
    return mapOpsFailure('db_error');
  }
  if (blockingId) {
    const pollId = String(blockingId);
    const { data: existing } = await service
      .from('polls')
      .select('id, status, generation_metadata')
      .eq('id', pollId)
      .maybeSingle();
    const meta = existing?.generation_metadata as Record<string, unknown> | null;
    const sameRun =
      input.run_id &&
      meta &&
      typeof meta.run_id === 'string' &&
      meta.run_id === input.run_id;
    const sameTopic =
      meta &&
      typeof meta.research_topic_id === 'string' &&
      meta.research_topic_id === input.research_topic_id;
    if (sameRun || (existing?.status === 'draft' && sameTopic)) {
      return {
        ok: true,
        poll_id: pollId,
        issue_id: issueId,
        created: false,
        research_topic_id: input.research_topic_id,
      };
    }
    return mapOpsFailure('poll_exists', pollId);
  }

  const { data: existingIssue, error: existingIssueError } = await service
    .from('stortinget_issues')
    .select('id')
    .eq('id', issueId)
    .maybeSingle();
  if (existingIssueError) {
    logPostgrestError('[ops/sak-poll-draft] load issue', existingIssueError);
    return mapOpsFailure('db_error');
  }
  if (!existingIssue) {
    const sourceTitle =
      buildResearchTopicPublicTitle(topic.output)?.trim() ||
      issueId;
    const sourceSummary = buildResearchTopicNeutralSummary(topic.output);
    const { error: issueError } = await service.from('stortinget_issues').insert({
      id: issueId,
      title: sourceTitle.slice(0, STORTINGET_POLL_TITLE_MAX),
      summary: sourceSummary.hasContent
        ? sourceSummary.text.trim().slice(0, STORTINGET_POLL_NEUTRAL_SUMMARY_MAX)
        : null,
      last_synced_at: new Date().toISOString(),
    });
    if (issueError) {
      logPostgrestError('[ops/sak-poll-draft] insert issue', issueError);
      return mapOpsFailure('db_error');
    }
  }

  const generation_metadata: Record<string, unknown> = {
    origin: 'n8n_sak_poll_draft',
    research_topic_id: input.research_topic_id,
    ...(input.run_id ? { run_id: input.run_id } : {}),
  };

  const { data, error } = await service
    .from('polls')
    .insert({
      track: 'stortinget',
      status: 'draft',
      title: input.title.trim(),
      neutral_summary: input.neutral_summary.trim(),
      source_urls: sourceUrls,
      stortinget_issue_id: issueId,
      generation_metadata,
    })
    .select('id')
    .single();

  if (error) {
    logPostgrestError('[ops/sak-poll-draft] insert poll', error);
    return mapOpsFailure('db_error');
  }

  return {
    ok: true,
    poll_id: String(data.id),
    issue_id: issueId,
    created: true,
    research_topic_id: input.research_topic_id,
  };
}