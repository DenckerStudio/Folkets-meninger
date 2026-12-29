import { requireAdmin } from '@/lib/admin/gate';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import {
  formatSomeDraftValidationError,
  newsletterDraftCreateSchema,
  newsletterDraftPatchSchema,
  publishingDraftGodkjenningPatchSchema,
  sanitizeSomeHashtagsInput,
  someDraftCreateSchema,
  someDraftPatchSchema,
  weeklyListmonkSyncSchema,
} from '@/lib/admin/publishing-studio/schemas';
import {
  composeSomePostText,
  isPublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { publishingDraftApprovedForExternalSync } from '@/lib/admin/publishing-studio/draft-state';
import { createPostizDraftFromStudio } from '@/lib/admin/publishing-studio/postiz-client';
import { authorizeSomeMotorGenerateRequest } from '@/lib/admin/publishing-studio/motor-auth';
import { normalizeBlogSomeDraftBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-guard';
import {
  createNewsletterDraftForAdmin,
  createSomeDraftForAdmin,
  getNewsletterDraftForAdmin,
  getSomeDraftForAdmin,
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
  updateNewsletterDraftForAdmin,
  updateSomeDraftForAdmin,
} from '@/lib/admin/publishing-studio/service';

export type PublishingStudioApiDeps = {
  requireAdmin: typeof requireAdmin;
  serviceRoleConfigured: () => boolean;
  capabilities: typeof loadPublishingStudioCapabilities;
  listSome: typeof listSomeDraftsForAdmin;
  getSome: typeof getSomeDraftForAdmin;
  createSome: typeof createSomeDraftForAdmin;
  updateSome: typeof updateSomeDraftForAdmin;
  listNewsletter: typeof listNewsletterDraftsForAdmin;
  getNewsletter: typeof getNewsletterDraftForAdmin;
  createNewsletter: typeof createNewsletterDraftForAdmin;
  updateNewsletter: typeof updateNewsletterDraftForAdmin;
};

export const publishingStudioApiDeps: PublishingStudioApiDeps = {
  requireAdmin,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
  capabilities: loadPublishingStudioCapabilities,
  listSome: listSomeDraftsForAdmin,
  getSome: getSomeDraftForAdmin,
  createSome: createSomeDraftForAdmin,
  updateSome: updateSomeDraftForAdmin,
  listNewsletter: listNewsletterDraftsForAdmin,
  getNewsletter: getNewsletterDraftForAdmin,
  createNewsletter: createNewsletterDraftForAdmin,
  updateNewsletter: updateNewsletterDraftForAdmin,
};

type JsonBody = Record<string, unknown>;

async function parseJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false };
  }
}

function storageUnavailable(): { status: number; body: JsonBody } {
  return {
    status: 503,
    body: { error: 'Utkastlagring er ikke konfigurert i dette miljøet.' },
  };
}

export async function handlePublishingStudioCapabilitiesGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const capabilities = deps.capabilities();
  return {
    status: 200,
    body: {
      capabilities,
    },
  };
}

export async function handleSomeDraftsGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { drafts, tableMissing } = await deps.listSome();
  return { status: 200, body: { drafts, tableMissing, capabilities: deps.capabilities().some } };
}

export async function handleSomeDraftsPost(
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = someDraftCreateSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: formatSomeDraftValidationError(parsed.error) } };
  }

  const normalized = await normalizeBlogSomeDraftBody({
    channel: parsed.data.channel,
    body_text: parsed.data.body_text ?? '',
    related_kind: parsed.data.related_kind ?? null,
    related_id: parsed.data.related_id ?? null,
    link_url: parsed.data.link_url ?? null,
  });
  if (!normalized.ok) {
    return { status: 400, body: { error: normalized.error } };
  }

  const payload = {
    ...parsed.data,
    body_text: normalized.body_text,
    hashtags: sanitizeSomeHashtagsInput(parsed.data.hashtags),
  };

  const created = await deps.createSome(payload, auth.userId);
  if (created.tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!created.draft) {
    return {
      status: 500,
      body: { error: created.error ?? 'Kunne ikke lagre SoMe-utkastet.' },
    };
  }
  return { status: 201, body: { draft: created.draft } };
}

export async function handleSomeDraftGet(
  id: string,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { draft, tableMissing } = await deps.getSome(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'SoMe-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleSomeDraftPatch(
  id: string,
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const approval = publishingDraftGodkjenningPatchSchema.safeParse(parsedJson.data);
  const parsed = approval.success
    ? approval
    : someDraftPatchSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    const error = 'error' in parsed && parsed.error ? parsed.error : null;
    return {
      status: 400,
      body: {
        error: error && 'issues' in error ? formatSomeDraftValidationError(error as never) : 'Ugyldig oppdatering',
      },
    };
  }

  const patch: Record<string, unknown> = approval.success
    ? { workflow_status: approval.data.workflow_status }
    : { ...parsed.data };
  if (!approval.success && 'hashtags' in parsed.data && parsed.data.hashtags) {
    patch.hashtags = sanitizeSomeHashtagsInput(parsed.data.hashtags);
  }

  const updated = await deps.updateSome(id, patch, auth.userId);
  if (updated.tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!updated.draft) {
    const status = updated.error?.includes('ikke funnet')
      ? 404
      : updated.error
        ? 409
        : 500;
    return {
      status,
      body: { error: updated.error ?? 'Kunne ikke lagre SoMe-utkastet.' },
    };
  }
  return { status: 200, body: { draft: updated.draft } };
}

export async function handleSomeDraftPostizPlanPost(
  id: string,
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const caps = deps.capabilities();
  if (!caps.some.postizSyncAvailable) {
    return {
      status: 503,
      body: {
        error:
          'Postiz-synk er ikke konfigurert (sett POSTIZ_API_URL, POSTIZ_API_KEY og integrasjons-id per kanal).',
      },
    };
  }

  const { draft, tableMissing } = await deps.getSome(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'SoMe-utkastet ble ikke funnet.' } };
  }

  if (!publishingDraftApprovedForExternalSync(draft.workflowStatus)) {
    return {
      status: 409,
      body: {
        error:
          'SoMe-utkastet må godkjennes i utkastkøen før det kan sendes til Postiz. Send utkastet til godkjenning og få det godkjent der først.',
      },
    };
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }
  const record =
    parsedJson.data && typeof parsedJson.data === 'object' && !Array.isArray(parsedJson.data)
      ? (parsedJson.data as Record<string, unknown>)
      : null;
  if (record?.mode === 'schedule') {
    return {
      status: 400,
      body: {
        error:
          'Postiz mottar kun utkast (draft) — planlegging skjer manuelt i Postiz etter overføring.',
      },
    };
  }

  const publishAt = draft.scheduledAt?.trim() || new Date().toISOString();

  if (!isPublishingSomeChannel(draft.channel)) {
    return { status: 400, body: { error: 'Ukjent SoMe-kanal.' } };
  }

  let linkUrlForPostiz = draft.linkUrl?.trim() || null;
  if (linkUrlForPostiz) {
    const { createShlinkShortUrlSequential } = await import(
      '@/lib/admin/publishing-studio/some-motor/short-link'
    );
    const short = await createShlinkShortUrlSequential(linkUrlForPostiz, {
      tags: ['some', 'postiz'],
    });
    if (short.ok) {
      linkUrlForPostiz = short.shortUrl.shortUrl;
    }
  }

  const threadContents =
    draft.threadParts.length > 0
      ? draft.threadParts.map((part, index, arr) =>
          composeSomePostText({
            body: part.bodyText,
            linkUrl: index === arr.length - 1 ? linkUrlForPostiz : null,
            hashtags: index === arr.length - 1 ? draft.hashtags : [],
          }),
        )
      : undefined;
  const postiz = await createPostizDraftFromStudio({
    channel: draft.channel,
    content: composeSomePostText({
      body: draft.bodyText,
      linkUrl: linkUrlForPostiz,
      hashtags: draft.hashtags,
    }),
    contentParts: threadContents,
    publishAtUtc: publishAt,
    type: 'draft',
  });
  if (!postiz.ok) {
    console.error('[admin/publishing-studio] postiz plan failed', {
      draftId: id,
      channel: draft.channel,
      mode: 'draft',
      status: postiz.status,
      error: postiz.error,
      shlinkApplied: Boolean(linkUrlForPostiz && linkUrlForPostiz !== draft.linkUrl),
    });
    return { status: postiz.status, body: { error: postiz.error } };
  }

  const linkPatch =
    linkUrlForPostiz && linkUrlForPostiz !== draft.linkUrl ? { link_url: linkUrlForPostiz } : {};

  const patch = {
    postiz_draft_ref: postiz.postId,
    ...linkPatch,
  };

  const patched = await deps.updateSome(id, patch, auth.userId, {
    allowPostizInternalSync: true,
  });
  if (patched.tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!patched.draft) {
    return {
      status: 500,
      body: {
        error:
          patched.error ??
          'Postiz-utkast ble opprettet, men lokal lagring feilet.',
      },
    };
  }
  const updated = patched.draft;

  const message = 'Utkast sendt til Postiz — ingenting er publisert eller planlagt automatisk.';

  return {
    status: 200,
    body: {
      ok: true,
      postizPostId: postiz.postId,
      draft: updated,
      mode: 'draft',
      message,
    },
  };
}

export async function handleWeeklyNewsletterListmonkPost(
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const caps = deps.capabilities();
  if (!caps.newsletter.listmonkSyncAvailable) {
    return {
      status: 503,
      body: { error: 'Listmonk API er ikke konfigurert i miljøet.' },
    };
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = weeklyListmonkSyncSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig nyhetsbrev-referanse' } };
  }

  const { draft, tableMissing } = await deps.getNewsletter(parsed.data.newsletter_draft_id);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Nyhetsbrev-utkastet ble ikke funnet.' } };
  }

  if (!publishingDraftApprovedForExternalSync(draft.workflowStatus)) {
    return {
      status: 409,
      body: {
        error:
          'Nyhetsbrevet må godkjennes i utkastkøen før det kan sendes til Listmonk som utkast.',
      },
    };
  }

  const html = draft.bodyHtml.trim();
  if (html.length < 40) {
    return {
      status: 400,
      body: { error: 'Nyhetsbrevet mangler lagret HTML — lagre utkastet på nytt i studioet.' },
    };
  }

  const subject = draft.subject.trim();
  if (subject.length < 4) {
    return { status: 400, body: { error: 'Emnelinjen er for kort.' } };
  }

  const { createListmonkDraftCampaign } = await import(
    '@/lib/admin/publishing-studio/weekly-newsletter/listmonk-client'
  );
  const result = await createListmonkDraftCampaign({
    name: subject.slice(0, 200),
    subject,
    body: html,
  });
  if (!result.ok) {
    return { status: result.status, body: { error: result.error } };
  }

  const campaignRef = String(result.campaignId);
  const patched = await deps.updateNewsletter(
    draft.id,
    { listmonk_campaign_ref: campaignRef },
    auth.userId,
  );
  if (patched.tableMissing || !patched.draft) {
    return {
      status: 502,
      body: {
        error:
          'Listmonk-utkast ble opprettet, men lokal referanse kunne ikke lagres. Sjekk Listmonk manuelt.',
        campaignId: result.campaignId,
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      campaignId: result.campaignId,
      status: 'draft',
      message: 'Utkast opprettet i Listmonk med status draft — ingenting sendt.',
      draft: patched.draft,
    },
  };
}

export async function handleNewsletterDraftsGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { drafts, tableMissing } = await deps.listNewsletter();
  return {
    status: 200,
    body: { drafts, tableMissing, capabilities: deps.capabilities().newsletter },
  };
}

export async function handleNewsletterDraftsPost(
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = newsletterDraftCreateSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig nyhetsbrev-utkast' } };
  }

  const { draft, tableMissing } = await deps.createNewsletter(parsed.data, auth.userId);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 500, body: { error: 'Kunne ikke lagre nyhetsbrev-utkastet.' } };
  }
  return { status: 201, body: { draft } };
}

export async function handleNewsletterDraftGet(
  id: string,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { draft, tableMissing } = await deps.getNewsletter(id);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Nyhetsbrev-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleNewsletterDraftPatch(
  id: string,
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const approval = publishingDraftGodkjenningPatchSchema.safeParse(parsedJson.data);
  const parsed = approval.success
    ? approval
    : newsletterDraftPatchSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig oppdatering' } };
  }

  const patch: Record<string, unknown> = approval.success
    ? { workflow_status: approval.data.workflow_status }
    : { ...parsed.data };

  const updated = await deps.updateNewsletter(id, patch, auth.userId);
  if (updated.tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!updated.draft) {
    const status = updated.error?.includes('ikke funnet') ? 404 : updated.error ? 409 : 404;
    return {
      status,
      body: { error: updated.error ?? 'Nyhetsbrev-utkastet ble ikke funnet.' },
    };
  }
  return { status: 200, body: { draft: updated.draft } };
}

type RunSomeMotorGenerationFn = typeof import('@/lib/admin/publishing-studio/some-motor/run').runSomeMotorGeneration;

export type SomeMotorGenerateApiDeps = PublishingStudioApiDeps & {
  runSomeMotor?: RunSomeMotorGenerationFn;
};

export async function handleSomeMotorGeneratePost(
  request: Request,
  deps: SomeMotorGenerateApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const authorized = await authorizeSomeMotorGenerateRequest(request, () => deps.requireAdmin());
  if (!authorized.ok) {
    return { status: authorized.status, body: { error: authorized.error } };
  }
  const actorUserId = authorized.actorUserId;

  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const runSomeMotor =
    deps.runSomeMotor ??
    (await import('@/lib/admin/publishing-studio/some-motor/run')).runSomeMotorGeneration;
  const result = await runSomeMotor(new Date(), actorUserId);
  return {
    status: 200,
    body: {
      ok: true,
      createdCount: result.created.length,
      skippedCount: result.skipped.length,
      created: result.created,
      skipped: result.skipped,
      channels: result.channels,
    },
  };
}

export async function handlePostizOverviewGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const { loadPostizStudioOverview } = await import(
    '@/lib/admin/publishing-studio/postiz-studio-overview'
  );
  const overview = await loadPostizStudioOverview();
  return { status: 200, body: { overview } };
}

export async function handleListmonkOverviewGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const { loadListmonkStudioOverview } = await import(
    '@/lib/admin/publishing-studio/listmonk-studio-overview'
  );
  const overview = await loadListmonkStudioOverview();
  return { status: 200, body: { overview } };
}