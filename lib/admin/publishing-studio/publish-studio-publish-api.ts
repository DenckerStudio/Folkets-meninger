import { z } from 'zod';
import type { PublishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { groupSomeDraftsIntoCaseSuggestions } from '@/lib/admin/publishing-studio/case-suggestions';
import {
  createSomePublishJob,
  executePostizPublishForPlan,
  listScheduledPublishJobs,
  patchPublishJobChannels,
  type PublishChannelPlan,
} from '@/lib/admin/publishing-studio/publish-jobs';
import { isPublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { buildSomeDraftStorageQualityFields } from '@/lib/admin/publishing-studio/some-quality-storage';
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
    action: z.enum(['cancel', 'reschedule']),
    scheduled_at: z.string().datetime().optional(),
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

  const caseCounts = new Map<string, number>();
  for (const d of drafts) {
    const key = d.caseKey ?? d.id;
    caseCounts.set(key, (caseCounts.get(key) ?? 0) + 1);
  }
  const duplicateCaseKeys = new Set(
    [...caseCounts.entries()].filter(([, n]) => n > 2).map(([k]) => k),
  );

  let updated = 0;
  for (const draft of drafts) {
    if (!isPublishingSomeChannel(draft.channel)) continue;
    const threadParts = draft.threadParts.length > 0 ? draft.threadParts : [];
    const fields = buildSomeDraftStorageQualityFields({
      channel: draft.channel,
      bodyText: draft.bodyText,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      threadParts,
      relatedKind: draft.relatedKind,
      relatedId: draft.relatedId,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
      duplicateCaseKeys,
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
  const publishAt =
    body.publish_now === true
      ? new Date().toISOString()
      : body.scheduled_at ?? new Date().toISOString();
  const postizType = body.publish_now === true ? 'schedule' : body.scheduled_at ? 'schedule' : 'draft';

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
    const plan: PublishChannelPlan = {
      channel,
      draftId,
      bodyText: preview?.body_text ?? draft.bodyText,
      threadParts:
        preview?.thread_parts?.map((p) => ({
          partIndex: p.partIndex,
          bodyText: p.bodyText,
        })) ?? draft.threadParts,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
    };
    const result = await executePostizPublishForPlan({
      plan,
      publishAtUtc: publishAt,
      type: postizType,
      draft,
    });
    channelStates.push({
      channel,
      draftId,
      status: result.ok ? (postizType === 'schedule' ? 'scheduled' : 'published') : 'failed',
      postizPostId: result.ok ? result.postId : null,
      error: result.ok ? null : result.error,
      lastAttemptAt: new Date().toISOString(),
    });
  }

  const allOk = channelStates.every((c) => c.status !== 'failed');
  const workflowStatus = allOk
    ? channelStates.some((c) => c.status === 'scheduled')
      ? 'scheduled'
      : 'published'
  : 'partial';

  const job = await createSomePublishJob({
    caseKey: body.case_key,
    idempotencyKey: body.idempotency_key,
    channels: channelStates,
    scheduledAt: body.publish_now ? null : body.scheduled_at ?? null,
    actorUserId,
  });
  if (job.tableMissing) {
    return { status: 503, body: { error: 'Tabellen for publiseringsjobber mangler.' } };
  }

  return {
    status: job.duplicate ? 200 : 201,
    body: {
      ok: allOk,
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

  const { jobs } = await listScheduledPublishJobs();
  const job = jobs.find((j) => j.id === jobId);
  if (!job) return { status: 404, body: { error: 'Jobben ble ikke funnet.' } };

  if (parsed.data.action === 'cancel') {
    const channels = job.channels.map((c) => ({ ...c, status: 'cancelled' as const }));
    await patchPublishJobChannels(jobId, channels, 'cancelled', actorUserId);
    return { status: 200, body: { ok: true, workflowStatus: 'cancelled' } };
  }

  if (!parsed.data.scheduled_at) {
    return { status: 400, body: { error: 'Mangler ny planlagt tid.' } };
  }
  await patchPublishJobChannels(jobId, job.channels, 'scheduled', actorUserId);
  return {
    status: 200,
    body: { ok: true, workflowStatus: 'scheduled', scheduledAt: parsed.data.scheduled_at },
  };
}