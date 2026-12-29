import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  composeSomePostText,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  buildPostizCreatePostRequestBody,
  createPostizDraftFromStudio,
  type CreatePostizDraftResult,
} from '@/lib/admin/publishing-studio/postiz-client';
import {
  buildCaseDedupIndex,
  buildPublishedCaseKeysByChannel,
  resolveCanonicalCaseKey,
} from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import type { SomeDraftQualityContext } from '@/lib/admin/publishing-studio/some-quality-storage';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { getServiceSupabase } from '@/lib/supabase';

export type PublishChannelPlan = {
  channel: PublishingSomeChannel;
  draftId: string;
  bodyText: string;
  threadParts: Array<{ partIndex: number; bodyText: string }>;
  linkUrl: string | null;
  hashtags: string[];
};

export type SomePublishJobRow = {
  id: string;
  caseKey: string;
  idempotencyKey: string;
  channels: Array<{
    channel: string;
    draftId: string;
    status: 'pending' | 'scheduled' | 'published' | 'failed' | 'cancelled';
    postizPostId?: string | null;
    error?: string | null;
    lastAttemptAt?: string | null;
    publishNow?: boolean;
  }>;
  scheduledAt: string | null;
  publishNow?: boolean;
  workflowStatus: string;
  createdAt: string;
  updatedAt: string;
};

function parseJob(raw: Record<string, unknown>): SomePublishJobRow | null {
  const channelsRaw = raw.channels;
  const channels = Array.isArray(channelsRaw)
    ? channelsRaw.filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    : [];
  return {
    id: String(raw.id),
    caseKey: String(raw.case_key ?? ''),
    idempotencyKey: String(raw.idempotency_key ?? ''),
    channels: channels.map((c) => ({
      channel: String(c.channel ?? ''),
      draftId: String(c.draftId ?? c.draft_id ?? ''),
      status: (c.status as SomePublishJobRow['channels'][0]['status']) ?? 'pending',
      postizPostId:
        typeof c.postizPostId === 'string'
          ? c.postizPostId
          : typeof c.postiz_post_id === 'string'
            ? c.postiz_post_id
            : null,
      error: typeof c.error === 'string' ? c.error : null,
      lastAttemptAt:
        typeof c.lastAttemptAt === 'string'
          ? c.lastAttemptAt
          : typeof c.last_attempt_at === 'string'
            ? c.last_attempt_at
            : null,
      publishNow: c.publishNow === true || c.publish_now === true,
    })),
    scheduledAt: typeof raw.scheduled_at === 'string' ? raw.scheduled_at : null,
    publishNow: raw.publish_now === true,
    workflowStatus: String(raw.workflow_status ?? 'pending'),
    createdAt: String(raw.created_at ?? ''),
    updatedAt: String(raw.updated_at ?? ''),
  };
}

export async function findPublishJobByIdempotencyKey(
  key: string,
): Promise<{ job: SomePublishJobRow | null; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_publish_jobs')
    .select('*')
    .eq('idempotency_key', key)
    .maybeSingle();
  if (error) {
    logPostgrestError('[publish-jobs] idempotency lookup', error);
    return {
      job: null,
      tableMissing: error.code === '42P01' || Boolean(error.message?.includes('does not exist')),
    };
  }
  if (!data) return { job: null, tableMissing: false };
  return { job: parseJob(data as Record<string, unknown>), tableMissing: false };
}

export async function getPublishJobById(
  jobId: string,
): Promise<{ job: SomePublishJobRow | null; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_publish_jobs')
    .select('*')
    .eq('id', jobId)
    .maybeSingle();
  if (error) {
    logPostgrestError('[publish-jobs] get', error);
    return {
      job: null,
      tableMissing: error.code === '42P01' || Boolean(error.message?.includes('does not exist')),
    };
  }
  if (!data) return { job: null, tableMissing: false };
  return { job: parseJob(data as Record<string, unknown>), tableMissing: false };
}

export async function updatePublishJobSchedule(
  jobId: string,
  scheduledAt: string | null,
  workflowStatus: string,
  actorUserId: string | null,
): Promise<boolean> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('publishing_some_publish_jobs')
    .update({
      scheduled_at: scheduledAt,
      workflow_status: workflowStatus,
      updated_by: actorUserId,
    })
    .eq('id', jobId);
  if (error) {
    logPostgrestError('[publish-jobs] update schedule', error);
    return false;
  }
  return true;
}

export async function listScheduledPublishJobs(): Promise<{
  jobs: SomePublishJobRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_publish_jobs')
    .select('*')
    .in('workflow_status', ['pending', 'scheduled', 'partial', 'failed'])
    .order('scheduled_at', { ascending: true, nullsFirst: false })
    .limit(50);
  if (error) {
    logPostgrestError('[publish-jobs] list', error);
    return {
      jobs: [],
      tableMissing: error.code === '42P01' || Boolean(error.message?.includes('does not exist')),
    };
  }
  return {
    jobs: (data ?? [])
      .map((row) => parseJob(row as Record<string, unknown>))
      .filter((j): j is SomePublishJobRow => Boolean(j)),
    tableMissing: false,
  };
}

export function buildThreadPostContents(plan: PublishChannelPlan): string[] {
  const parts = plan.threadParts.length > 0 ? plan.threadParts : [{ partIndex: 0, bodyText: plan.bodyText }];
  return parts.map((part, index) =>
    composeSomePostText({
      body: part.bodyText,
      linkUrl: index === parts.length - 1 ? plan.linkUrl : null,
      hashtags: index === parts.length - 1 ? plan.hashtags : [],
    }),
  );
}

export async function executePostizPublishForPlan(args: {
  plan: PublishChannelPlan;
  publishAtUtc: string;
  type: 'draft' | 'schedule';
  draft: SomeDraftRow;
  fetchImpl?: typeof fetch;
  qualityContext?: SomeDraftQualityContext;
  sourceCorpus?: string;
  allDrafts?: SomeDraftRow[];
}): Promise<CreatePostizDraftResult> {
  const linkCheck = args.plan.linkUrl
    ? await verifySomeLinkShowsArticle(args.plan.linkUrl, { fetchImpl: args.fetchImpl })
    : { ok: true as const };
  const canonicalCaseKey = resolveCanonicalCaseKey(
    args.draft,
    args.qualityContext?.blogSlugToIssueId,
  );
  let duplicateChannelKeys: ReadonlySet<string> | undefined;
  let publishedCaseKeysOnChannel: ReadonlySet<string> | undefined;
  if (args.qualityContext) {
    const dedup = buildCaseDedupIndex(
      args.qualityContext.allDrafts,
      args.qualityContext.blogSlugToIssueId,
    );
    duplicateChannelKeys = dedup.duplicateChannelKeys;
    publishedCaseKeysOnChannel = buildPublishedCaseKeysByChannel(
      args.qualityContext.allDrafts,
      args.qualityContext.jobChannelRows ?? [],
    );
  }
  const sourceCorpus =
    args.sourceCorpus ??
    (args.qualityContext?.loadSourceCorpus
      ? await args.qualityContext.loadSourceCorpus(args.draft)
      : '');

  const quality = runSomeQualityGates({
    channel: args.plan.channel,
    bodyText: args.plan.bodyText,
    linkUrl: args.plan.linkUrl,
    hashtags: args.plan.hashtags,
    threadParts: args.plan.threadParts,
    generationFingerprint: args.draft.generationFingerprint,
    caseKey: args.draft.caseKey,
    canonicalCaseKey,
    relatedTitle: args.draft.relatedTitle,
    linkReachable: linkCheck.ok,
    internalFactReceipt: args.draft.internalFactReceipt,
    sourceCorpus,
    duplicateChannelKeys,
    publishedCaseKeysOnChannel,
  });
  if (!quality.ok) {
    return {
      ok: false,
      status: 422,
      error: quality.reasons[0] ?? 'Kvalitetssperre før publisering.',
    };
  }

  const contents = buildThreadPostContents(args.plan);
  const primary = contents[0] ?? '';
  return createPostizDraftFromStudio({
    channel: args.plan.channel,
    content: primary,
    contentParts: contents,
    publishAtUtc: args.publishAtUtc,
    type: args.type,
  });
}

export async function createSomePublishJob(input: {
  caseKey: string;
  idempotencyKey: string;
  channels: SomePublishJobRow['channels'];
  scheduledAt: string | null;
  publishNow?: boolean;
  actorUserId: string | null;
}): Promise<{ job: SomePublishJobRow | null; tableMissing: boolean; duplicate?: boolean }> {
  const existing = await findPublishJobByIdempotencyKey(input.idempotencyKey);
  if (existing.tableMissing) return { job: null, tableMissing: true };
  if (existing.job) return { job: existing.job, tableMissing: false, duplicate: true };

  const service = getServiceSupabase();
  const status = input.scheduledAt ? 'scheduled' : 'pending';
  const { data, error } = await service
    .from('publishing_some_publish_jobs')
    .insert({
      case_key: input.caseKey,
      idempotency_key: input.idempotencyKey,
      channels: input.channels,
      scheduled_at: input.scheduledAt,
      workflow_status: status,
      publish_now: input.publishNow === true,
      created_by: input.actorUserId,
      updated_by: input.actorUserId,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      const again = await findPublishJobByIdempotencyKey(input.idempotencyKey);
      return { job: again.job, tableMissing: false, duplicate: true };
    }
    logPostgrestError('[publish-jobs] create', error);
    return { job: null, tableMissing: error.code === '42P01' };
  }
  return { job: parseJob(data as Record<string, unknown>), tableMissing: false };
}

export async function patchPublishJobChannels(
  jobId: string,
  channels: SomePublishJobRow['channels'],
  workflowStatus: string,
  actorUserId: string | null,
): Promise<boolean> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('publishing_some_publish_jobs')
    .update({
      channels,
      workflow_status: workflowStatus,
      updated_by: actorUserId,
    })
    .eq('id', jobId);
  if (error) {
    logPostgrestError('[publish-jobs] patch', error);
    return false;
  }
  return true;
}

/** Eksponert for tester — sjekker at flerdelspayload bygges riktig. */
export function previewPostizThreadPayload(
  plan: PublishChannelPlan,
  integrationId: string,
  publishAtUtc: string,
  type: 'draft' | 'schedule',
): Record<string, unknown> {
  const contents = buildThreadPostContents(plan);
  return buildPostizCreatePostRequestBody({
    channel: plan.channel,
    content: contents[0] ?? '',
    contentParts: contents,
    publishAtUtc,
    integrationId,
    type,
  });
}