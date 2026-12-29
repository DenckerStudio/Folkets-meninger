import { z } from 'zod';
import type { PublishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { groupSomeDraftsIntoCaseSuggestions } from '@/lib/admin/publishing-studio/case-suggestions';
import {
  createSomePublishJob,
  executePostizPublishForPlan,
  findPublishJobByIdempotencyKey,
  getPublishJobById,
  listScheduledPublishJobs,
  patchPublishJobChannels,
  updatePublishJobSchedule,
  type PublishChannelPlan,
} from '@/lib/admin/publishing-studio/publish-jobs';
import {
  deletePostizPostFromStudio,
  reschedulePostizPostFromStudio,
} from '@/lib/admin/publishing-studio/postiz-client';
import { isPublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { buildSomeDraftStorageQualityFieldsAsync } from '@/lib/admin/publishing-studio/some-quality-storage';
import { getSomeDraftForAdmin, listSomeDraftsForAdmin } from '@/lib/admin/publishing-studio/service';

const publishJobPostSchema = z
  .object({
    case_key: z.string().min(2).max(200),
    idempotency_key: z.string().min(8).max(200),
    channels: z.array(z.enum(['x', 'bluesky'])).min(1).max(2),
    draft_ids: z.record(z.string(), z.string().uuid()).optional(),
    scheduled_at: z.string().datetime().nullable().optional(),
    publish_now: z.boolean().optional(),
    previews: z
      .record(
        z.string(),
        z.object({
          body_text: z.string().max(8000),
          thread_parts: z
            .array(
              z.object({
                partIndex: z.number().int().min(0),
                bodyText: z.string().max(4000),
              }),
            )
            .optional(),
        }),
      )
      .optional(),
  })
  .strict();

const publishJobPatchSchema = z
  .object({
    action: z.enum(['cancel', 'reschedule', 'retry']),
    scheduled_at: z.string().datetime().optional(),
    channel: z.enum(['x', 'bluesky']).optional(),
    previews: z
      .record(
        z.string(),
        z.object({
          body_text: z.string().max(8000),
          thread_parts: z
            .array(
              z.object({
                partIndex: z.number().int().min(0),
                bodyText: z.string().max(4000),
              }),
            )
            .optional(),
        }),
      )
      .optional(),
  })
  .strict();

type JsonBody = Record<string, unknown>;

export async function handleCaseSuggestionsGet(
  deps: Pick<PublishingStudioApiDeps, 'requireAdmin' | 'serviceRoleConfigured' | 'listSome'>,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert.' } };
  }
  const { drafts, tableMissing } = await deps.listSome();
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  return {
    status: 200,
    body: { suggestions: groupSomeDraftsIntoCaseSuggestions(drafts) },
  };
}

export async function handleSomeQualityRefreshPost(
  deps: Pick<PublishingStudioApiDeps, 'requireAdmin' | 'serviceRoleConfigured' | 'listSome' | 'updateSome'>,
  actorUserId: string,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert.' } };
  }
  const { drafts, tableMissing } = await listSomeDraftsForAdmin({ includeRejected: true });
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen mangler.' } };
  }

  const { jobs } = await listScheduledPublishJobs();
  const jobChannelRows = jobs.flatMap((job) =>
    job.channels.map((c) => ({
      caseKey: job.caseKey,
      channel: c.channel,
      status: c.status,
    })),
  );
  const qualityContext = { allDrafts: drafts, jobChannelRows };

  let updated = 0;
  for (const draft of drafts) {
    if (!isPublishingSomeChannel(draft.channel)) continue;
    const threadParts = draft.threadParts.length > 0 ? draft.threadParts : [];
    const fields = await buildSomeDraftStorageQualityFieldsAsync({
      channel: draft.channel,
      bodyText: draft.bodyText,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      threadParts,
      relatedKind: draft.relatedKind,
      relatedId: draft.relatedId,
      relatedTitle: draft.relatedTitle,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
      context: qualityContext,
      draftForCanonical: draft,
    });
    const result = await deps.updateSome(
      draft.id,
      {
        case_key: fields.case_key,
        thread_parts: fields.thread_parts,
        quality_gate: fields.quality_gate,
      },
      actorUserId,
      { allowPostizInternalSync: true },
    );
    if (result.draft) updated += 1;
  }

  return { status: 200, body: { ok: true, updatedCount: updated } };
}

export async function handlePublishJobsGet(
  deps: Pick<PublishingStudioApiDeps, 'requireAdmin' | 'serviceRoleConfigured'>,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert.' } };
  }
  const { jobs, tableMissing } = await listScheduledPublishJobs();
  if (tableMissing) {
    return { status: 503, body: { error: 'Tabellen for publiseringsjobber mangler (migrasjon).' } };
  }
  return { status: 200, body: { jobs } };
}

export async function handlePublishJobsPost(
  request: Request,
  deps: Pick<PublishingStudioApiDeps, 'requireAdmin' | 'serviceRoleConfigured'>,
  actorUserId: string,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert.' } };
  }

  let parsedJson: unknown;
  try {
    parsedJson = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }
  const parsed = publishJobPostSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig publiseringsforespørsel.' } };
  }

  const body = parsed.data;

  const existingJob = await findPublishJobByIdempotencyKey(body.idempotency_key);
  if (existingJob.tableMissing) {
    return { status: 503, body: { error: 'Tabellen for publiseringsjobber mangler.' } };
  }
  if (existingJob.job) {
    return {
      status: 200,
      body: {
        ok: true,
        duplicate: true,
        job: existingJob.job,
        channels: existingJob.job.channels,
        workflowStatus: existingJob.job.workflowStatus,
      },
    };
  }

  const publishNow = body.publish_now === true;
  const scheduledAtIso = body.scheduled_at ?? null;
  const publishAt = publishNow
    ? new Date().toISOString()
    : scheduledAtIso ?? new Date().toISOString();
  const postizType: 'draft' | 'schedule' =
    publishNow || scheduledAtIso ? 'schedule' : 'draft';

  const { drafts: allDrafts } = await listSomeDraftsForAdmin({ includeRejected: true });
  const { jobs: scheduledJobs } = await listScheduledPublishJobs();
  const qualityContext = {
    allDrafts,
    jobChannelRows: scheduledJobs.flatMap((job) =>
      job.channels.map((c) => ({
        caseKey: job.caseKey,
        channel: c.channel,
        status: c.status,
      })),
    ),
  };

  const channelStates: Array<{
    channel: string;
    draftId: string;
    status: 'pending' | 'scheduled' | 'published' | 'failed' | 'cancelled';
    postizPostId?: string | null;
    error?: string | null;
    lastAttemptAt?: string | null;
  }> = [];

  for (const channel of body.channels) {
    const draftId = body.draft_ids?.[channel];
    if (!draftId) {
      return { status: 400, body: { error: `Mangler utkast-id for kanal ${channel}.` } };
    }
    const { draft } = await getSomeDraftForAdmin(draftId);
    if (!draft || draft.channel !== channel) {
      return { status: 404, body: { error: `Fant ikke utkast for ${channel}.` } };
    }
    const preview = body.previews?.[channel];
    const previewText = preview?.body_text ?? draft.bodyText;
    const previewThread =
      preview?.thread_parts?.map((p) => ({
        partIndex: p.partIndex,
        bodyText: p.bodyText,
      })) ??
      (draft.threadParts.length > 0
        ? draft.threadParts.map((p, index) =>
            index === 0 ? { ...p, bodyText: previewText } : p,
          )
        : [{ partIndex: 0, bodyText: previewText }]);
    const plan: PublishChannelPlan = {
      channel,
      draftId,
      bodyText: previewText,
      threadParts: previewThread,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
    };
    const result = await executePostizPublishForPlan({
      plan,
      publishAtUtc: publishAt,
      type: postizType,
      draft,
      qualityContext,
    });
    let status: (typeof channelStates)[0]['status'] = 'failed';
    if (result.ok) {
      if (publishNow) status = 'published';
      else if (scheduledAtIso) status = 'scheduled';
      else status = 'pending';
    }
    channelStates.push({
      channel,
      draftId,
      status,
      postizPostId: result.ok ? result.postId : null,
      error: result.ok ? null : result.error,
      lastAttemptAt: new Date().toISOString(),
    });
  }

  const allOk = channelStates.every((c) => c.status !== 'failed');
  const anyFailed = channelStates.some((c) => c.status === 'failed');
  const workflowStatus = anyFailed
    ? allOk
      ? 'partial'
      : channelStates.every((c) => c.status === 'failed')
        ? 'failed'
        : 'partial'
    : publishNow
      ? 'published'
      : scheduledAtIso
        ? 'scheduled'
        : 'pending';

  const job = await createSomePublishJob({
    caseKey: body.case_key,
    idempotencyKey: body.idempotency_key,
    channels: channelStates,
    scheduledAt: publishNow ? null : scheduledAtIso,
    actorUserId,
  });
  if (job.tableMissing) {
    return { status: 503, body: { error: 'Tabellen for publiseringsjobber mangler.' } };
  }

  return {
    status: job.duplicate ? 200 : 201,
    body: {
      ok: !anyFailed,
      duplicate: job.duplicate === true,
      job: job.job,
      workflowStatus,
      channels: channelStates,
    },
  };
}

export async function handlePublishJobPatch(
  jobId: string,
  request: Request,
  deps: Pick<PublishingStudioApiDeps, 'requireAdmin' | 'serviceRoleConfigured'>,
  actorUserId: string,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Utkastlagring er ikke konfigurert.' } };
  }

  let parsedJson: unknown;
  try {
    parsedJson = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }
  const parsed = publishJobPatchSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig oppdatering.' } };
  }

  const loaded = await getPublishJobById(jobId);
  if (loaded.tableMissing) {
    return { status: 503, body: { error: 'Tabellen for publiseringsjobber mangler.' } };
  }
  const job = loaded.job;
  if (!job) return { status: 404, body: { error: 'Jobben ble ikke funnet.' } };

  if (parsed.data.action === 'cancel') {
    for (const ch of job.channels) {
      if (ch.postizPostId) {
        await deletePostizPostFromStudio(ch.postizPostId);
      }
    }
    const channels = job.channels.map((c) => ({ ...c, status: 'cancelled' as const }));
    await patchPublishJobChannels(jobId, channels, 'cancelled', actorUserId);
    return { status: 200, body: { ok: true, workflowStatus: 'cancelled' } };
  }

  if (parsed.data.action === 'reschedule') {
    if (!parsed.data.scheduled_at) {
      return { status: 400, body: { error: 'Mangler ny planlagt tid.' } };
    }
    for (const ch of job.channels) {
      if (ch.postizPostId && ch.status !== 'cancelled' && ch.status !== 'failed') {
        const moved = await reschedulePostizPostFromStudio(ch.postizPostId, parsed.data.scheduled_at);
        if (!moved.ok) {
          return { status: moved.status, body: { error: moved.error } };
        }
      }
    }
    await updatePublishJobSchedule(jobId, parsed.data.scheduled_at, 'scheduled', actorUserId);
    return {
      status: 200,
      body: { ok: true, workflowStatus: 'scheduled', scheduledAt: parsed.data.scheduled_at },
    };
  }

  const channel = parsed.data.channel;
  if (!channel) {
    return { status: 400, body: { error: 'Mangler kanal for nytt forsøk.' } };
  }
  const target = job.channels.find((c) => c.channel === channel);
  if (!target) {
    return { status: 404, body: { error: `Kanal ${channel} finnes ikke på jobben.` } };
  }
  if (target.status !== 'failed') {
    return { status: 400, body: { error: 'Bare feilede kanaler kan prøves på nytt.' } };
  }
  const { draft } = await getSomeDraftForAdmin(target.draftId);
  if (!draft || draft.channel !== channel) {
    return { status: 404, body: { error: 'Fant ikke utkast for kanalen.' } };
  }
  const preview = parsed.data.previews?.[channel];
  const previewText = preview?.body_text ?? draft.bodyText;
  const previewThread =
    preview?.thread_parts?.map((p) => ({
      partIndex: p.partIndex,
      bodyText: p.bodyText,
    })) ??
    (draft.threadParts.length > 0
      ? draft.threadParts.map((p, index) => (index === 0 ? { ...p, bodyText: previewText } : p))
      : [{ partIndex: 0, bodyText: previewText }]);
  const publishAt = job.scheduledAt ?? new Date().toISOString();
  const postizType = job.scheduledAt ? ('schedule' as const) : ('draft' as const);
  const { drafts: allDrafts } = await listSomeDraftsForAdmin({ includeRejected: true });
  const { jobs: scheduledJobs } = await listScheduledPublishJobs();
  const result = await executePostizPublishForPlan({
    plan: {
      channel,
      draftId: target.draftId,
      bodyText: previewText,
      threadParts: previewThread,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
    },
    publishAtUtc: publishAt,
    type: postizType,
    draft,
    qualityContext: {
      allDrafts,
      jobChannelRows: scheduledJobs.flatMap((j) =>
        j.channels.map((c) => ({ caseKey: j.caseKey, channel: c.channel, status: c.status })),
      ),
    },
  });
  const nextChannels = job.channels.map((c) => {
    if (c.channel !== channel) return c;
    if (!result.ok) {
      return {
        ...c,
        status: 'failed' as const,
        error: result.error,
        lastAttemptAt: new Date().toISOString(),
      };
    }
    return {
      ...c,
      status: job.scheduledAt ? ('scheduled' as const) : ('pending' as const),
      postizPostId: result.postId,
      error: null,
      lastAttemptAt: new Date().toISOString(),
    };
  });
  const workflowStatus = nextChannels.every((c) => c.status === 'failed')
    ? 'failed'
    : nextChannels.some((c) => c.status === 'failed')
      ? 'partial'
      : job.scheduledAt
        ? 'scheduled'
        : 'pending';
  await patchPublishJobChannels(jobId, nextChannels, workflowStatus, actorUserId);
  return {
    status: result.ok ? 200 : 502,
    body: {
      ok: result.ok,
      workflowStatus,
      channels: nextChannels,
      error: result.ok ? undefined : result.error,
    },
  };
}