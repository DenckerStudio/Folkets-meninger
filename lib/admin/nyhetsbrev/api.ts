import { z } from 'zod';
import { authorizeSomeMotorGenerateRequest } from '@/lib/admin/publishing-studio/motor-auth';
import { generateWeeklyNyhetsbrevDraft } from '@/lib/admin/nyhetsbrev/generate-weekly';
import {
  claimNyhetsbrevDraftForApproval,
  finalizeNyhetsbrevApproval,
  getNyhetsbrevDraft,
  listNyhetsbrevHistory,
  listOpenAutoNyhetsbrevDraft,
  isNyhetsbrevDraftInApprovalFlight,
  persistNyhetsbrevListmonkCampaignRef,
  rejectNyhetsbrevDraftAsEditable,
  rejectNyhetsbrevDraftAfterListmonkCancel,
  rejectNyhetsbrevDraftFromGodkjent,
  revertNyhetsbrevApprovalClaim,
  updateNyhetsbrevDraftContent,
} from '@/lib/admin/nyhetsbrev/service';
import { loadNewsletterSendSettings, updateNewsletterSendSettings } from '@/lib/admin/nyhetsbrev/settings';
import { verifyNyhetsbrevItemLinks, nyhetsbrevLinkChecksBlocking } from '@/lib/admin/nyhetsbrev/link-check';
import {
  cancelListmonkCampaign,
  createOrScheduleListmonkNewsletter,
} from '@/lib/admin/nyhetsbrev/listmonk-schedule';
import { renderNyhetsbrevBodyHtml } from '@/lib/admin/nyhetsbrev/build-html';
import type { NyhetsbrevDraftItem, NyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/types';
import { nyhetsbrevGenerationFridayInstant } from '@/lib/admin/nyhetsbrev/window';
import { classifyNyhetsbrevReject } from '@/lib/admin/nyhetsbrev/reject-policy';
import {
  planNyhetsbrevSendAt,
  validateNyhetsbrevSendPlanBeforeListmonk,
} from '@/lib/admin/nyhetsbrev/send-plan';
import { nyhetsbrevItemsMissingRequiredLinks } from '@/lib/admin/nyhetsbrev/draft-validation';
import { getServiceSupabase } from '@/lib/supabase';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { listPublishedBlogPosts } from '@/lib/blog/service';

const itemSchema = z.object({
  id: z.string().min(1).max(120),
  kind: z.enum(['blog', 'sak', 'poll', 'stats', 'custom']),
  blockId: z.enum(['blogg', 'avstemninger', 'stortinget', 'tall']),
  title: z.string().min(1).max(300),
  url: z.string().max(2000),
  teaser: z.string().max(2000).nullable().optional(),
  eventDate: z.string().max(80).nullable().optional(),
  meta: z
    .record(z.string(), z.union([z.string(), z.number(), z.null()]))
    .optional(),
});

const patchSchema = z.object({
  expected_updated_at: z.string().min(1),
  subject: z.string().min(4).max(200).optional(),
  intro_text: z.string().max(4000).optional(),
  items: z.array(itemSchema).optional(),
  blocks: z
    .array(
      z.object({
        id: z.enum(['blogg', 'avstemninger', 'stortinget', 'tall']),
        title: z.string().min(1).max(120),
        itemIds: z.array(z.string().min(1)),
      }),
    )
    .optional(),
});

const approveSchema = z.object({
  expected_updated_at: z.string().min(1),
  confirm_late_send: z.boolean().optional(),
});

const rejectSchema = z.object({
  confirm_listmonk_cancel: z.boolean().optional(),
});

const settingsSchema = z.object({
  send_hour: z.number().int().min(0).max(23),
  send_minute: z.number().int().min(0).max(59),
});

const searchSchema = z.object({
  q: z.string().min(1).max(80),
  kind: z.enum(['blog', 'poll', 'sak']),
});

export type AdminGate = () => Promise<
  { ok: true; userId: string } | { ok: false; status: number; error: string }
>;

function resolveDraftGenerationFriday(sources: NyhetsbrevWeeklySources): Date {
  if (sources.generationFridayIso) {
    return new Date(sources.generationFridayIso);
  }
  return nyhetsbrevGenerationFridayInstant(new Date(sources.windowEndIso));
}

export async function handleNyhetsbrevWeeklyGeneratePost(
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await authorizeSomeMotorGenerateRequest(request, requireAdmin);
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const result = await generateWeeklyNyhetsbrevDraft();
  if (result.status === 'created' || result.status === 'duplicate') {
    return {
      status: result.status === 'created' ? 201 : 200,
      body: { ok: true, status: result.status, newsletter_draft_id: result.draftId },
    };
  }
  if (result.status === 'skipped') {
    return { status: 200, body: { ok: true, status: result.status, reason: result.reason } };
  }
  return { status: 500, body: { error: result.error } };
}

export async function handleNyhetsbrevCurrentGet(
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };

  const [draft, history, settings] = await Promise.all([
    listOpenAutoNyhetsbrevDraft(),
    listNyhetsbrevHistory(12),
    loadNewsletterSendSettings(),
  ]);

  const sendPlan =
    draft?.weeklySources != null
      ? planNyhetsbrevSendAt(
          new Date(),
          settings,
          resolveDraftGenerationFriday(draft.weeklySources),
        )
      : null;

  return {
    status: 200,
    body: {
      draft,
      history,
      settings,
      sendPlan,
    },
  };
}

export async function handleNyhetsbrevPatch(
  id: string,
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) return { status: 400, body: { error: 'Ugyldig payload' } };

  const existing = await getNyhetsbrevDraft(id);
  if (!existing?.weeklySources) return { status: 404, body: { error: 'Fant ikke utkastet.' } };

  const weeklySources = parsed.data.blocks
    ? { ...existing.weeklySources, blocks: parsed.data.blocks }
    : existing.weeklySources;
  const items = (parsed.data.items ?? existing.items) as NyhetsbrevDraftItem[];

  const updated = await updateNyhetsbrevDraftContent(
    id,
    {
      subject: parsed.data.subject,
      introText: parsed.data.intro_text,
      items,
      weeklySources,
    },
    auth.userId,
    parsed.data.expected_updated_at,
  );
  if (!updated.ok) return { status: updated.status, body: { error: updated.error } };
  return { status: 200, body: { ok: true, draft: updated.row } };
}

export async function handleNyhetsbrevApprovePost(
  id: string,
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  const json = await request.json().catch(() => ({}));
  const parsed = approveSchema.safeParse(json);
  if (!parsed.success) return { status: 400, body: { error: 'Ugyldig payload' } };

  const preview = await getNyhetsbrevDraft(id);
  if (!preview?.weeklySources) return { status: 404, body: { error: 'Fant ikke utkastet.' } };

  const settings = await loadNewsletterSendSettings();
  let sendPlan = planNyhetsbrevSendAt(
    new Date(),
    settings,
    resolveDraftGenerationFriday(preview.weeklySources),
  );
  if (sendPlan.requiresConfirm && !parsed.data.confirm_late_send) {
    return {
      status: 409,
      body: {
        error: 'Bekreft sen utsendelse.',
        sendPlan,
        requiresConfirm: true,
      },
    };
  }

  const claimed = await claimNyhetsbrevDraftForApproval({
    id,
    expectedUpdatedAt: parsed.data.expected_updated_at,
    actorUserId: auth.userId,
  });
  if (!claimed.ok) {
    return { status: claimed.status, body: { error: claimed.error } };
  }

  const draft = claimed.row;
  if (!draft.weeklySources) {
    await revertNyhetsbrevApprovalClaim(id, auth.userId);
    return { status: 500, body: { error: 'Utkast mangler kilde-metadata.' } };
  }

  const missingLinks = nyhetsbrevItemsMissingRequiredLinks(draft.items);
  if (missingLinks.length > 0) {
    await revertNyhetsbrevApprovalClaim(id, auth.userId);
    return {
      status: 409,
      body: { error: 'Minst ett element mangler lenke.', missingLinks },
    };
  }

  const bodyHtml = renderNyhetsbrevBodyHtml({
    introText: draft.introText,
    blocks: draft.weeklySources.blocks,
    items: draft.items,
  });

  const linkChecks = await verifyNyhetsbrevItemLinks(draft.items);
  const broken = nyhetsbrevLinkChecksBlocking(linkChecks);
  if (broken.length > 0) {
    await revertNyhetsbrevApprovalClaim(id, auth.userId);
    return { status: 409, body: { error: 'Minst én lenke er utilgjengelig.', brokenLinks: broken } };
  }

  const confirmLate = parsed.data.confirm_late_send === true;
  sendPlan = planNyhetsbrevSendAt(
    new Date(),
    settings,
    resolveDraftGenerationFriday(draft.weeklySources),
  );
  const sendGate = validateNyhetsbrevSendPlanBeforeListmonk(sendPlan, confirmLate);
  if (!sendGate.ok) {
    await revertNyhetsbrevApprovalClaim(id, auth.userId);
    return {
      status: sendGate.status,
      body: {
        error: sendGate.error,
        ...(sendGate.requiresConfirm
          ? { requiresConfirm: true, sendPlan: sendGate.sendPlan }
          : {}),
      },
    };
  }

  const listmonk = await createOrScheduleListmonkNewsletter({
    existingCampaignRef: draft.listmonkCampaignRef,
    name: draft.draftName || draft.subject,
    subject: draft.subject,
    bodyHtml,
    scheduledAtIso: sendPlan.scheduledAtIso,
    persistCampaignRef: async (campaignId) =>
      persistNyhetsbrevListmonkCampaignRef(id, String(campaignId)),
    isApprovalClaimActive: () => isNyhetsbrevDraftInApprovalFlight(id),
  });

  if (!listmonk.ok) {
    if (await isNyhetsbrevDraftInApprovalFlight(id)) {
      await revertNyhetsbrevApprovalClaim(id, auth.userId);
    }
    return { status: listmonk.status, body: { error: listmonk.error } };
  }

  const finalized = await finalizeNyhetsbrevApproval({
    id,
    actorUserId: auth.userId,
    scheduledAtIso: sendPlan.scheduledAtIso,
    listmonkCampaignRef: String(listmonk.campaignId),
  });
  if (!finalized) {
    return {
      status: 500,
      body: {
        error:
          'Listmonk-kampanje ble planlagt, men lokal status kunne ikke lagres. Sjekk Listmonk manuelt.',
        campaignId: listmonk.campaignId,
      },
    };
  }

  return { status: 200, body: { ok: true, sendPlan, campaignId: listmonk.campaignId } };
}

export async function handleNyhetsbrevRejectPost(
  id: string,
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };

  const json = await request.json().catch(() => ({}));
  const parsed = rejectSchema.safeParse(json);
  if (!parsed.success) return { status: 400, body: { error: 'Ugyldig payload' } };

  const existing = await getNyhetsbrevDraft(id);
  if (!existing) return { status: 404, body: { error: 'Fant ikke utkastet.' } };

  const rejectPath = classifyNyhetsbrevReject(
    existing.workflowStatus,
    existing.listmonkCampaignRef,
  );
  if (rejectPath === 'not_allowed') {
    return { status: 409, body: { error: 'Utkastet kan ikke avvises i denne statusen.' } };
  }

  if (rejectPath === 'listmonk_cancel_required') {
    if (!parsed.data.confirm_listmonk_cancel) {
      return {
        status: 409,
        body: {
          error: 'Bekreft at Listmonk-kampanjen kanselleres før avvisning.',
          requiresListmonkCancel: true,
        },
      };
    }
    const campaignId = Number.parseInt(existing.listmonkCampaignRef ?? '', 10);
    if (!Number.isFinite(campaignId)) {
      return { status: 409, body: { error: 'Ugyldig Listmonk-referanse.' } };
    }
    const cancelled = await cancelListmonkCampaign(campaignId);
    if (!cancelled.ok) {
      return {
        status: cancelled.status,
        body: {
          error: `${cancelled.error} Listmonk-referansen (${existing.listmonkCampaignRef}) er beholdt i utkastet.`,
        },
      };
    }
    const rejected =
      existing.workflowStatus === 'scheduled'
        ? await rejectNyhetsbrevDraftAfterListmonkCancel(id, auth.userId)
        : await rejectNyhetsbrevDraftFromGodkjent(id, auth.userId);
    if (!rejected.ok) return { status: rejected.status, body: { error: rejected.error } };
    return { status: 200, body: { ok: true, draft: null } };
  }

  if (rejectPath === 'godkjent_inflight') {
    const rejected = await rejectNyhetsbrevDraftFromGodkjent(id, auth.userId);
    if (!rejected.ok) return { status: rejected.status, body: { error: rejected.error } };
    return { status: 200, body: { ok: true, draft: null } };
  }

  const result = await rejectNyhetsbrevDraftAsEditable(id, auth.userId);
  if (!result.ok) {
    return { status: result.status, body: { error: result.error } };
  }
  return { status: 200, body: { ok: true, draft: null } };
}

export async function handleNyhetsbrevSettingsPatch(
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  const json = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(json);
  if (!parsed.success) return { status: 400, body: { error: 'Ugyldig innstillinger.' } };
  const result = await updateNewsletterSendSettings(
    { sendHour: parsed.data.send_hour, sendMinute: parsed.data.send_minute },
    auth.userId,
  );
  if (!result.ok) return { status: 500, body: { error: result.error } };
  return { status: 200, body: { ok: true, settings: result.settings } };
}

export async function handleNyhetsbrevSearchGet(
  request: Request,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };

  const url = new URL(request.url);
  const parsed = searchSchema.safeParse({
    q: url.searchParams.get('q') ?? '',
    kind: url.searchParams.get('kind') ?? 'blog',
  });
  if (!parsed.success) return { status: 400, body: { error: 'Ugyldig søk' } };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 200, body: { results: [] } };
  }

  const service = getServiceSupabase();
  const q = parsed.data.q.trim();
  const results: Array<{ id: string; title: string; url: string; kind: string }> = [];

  if (parsed.data.kind === 'blog') {
    const posts = await listPublishedBlogPosts(60).catch(() => []);
    const qLower = q.toLowerCase();
    for (const post of posts) {
      if (!post.title.toLowerCase().includes(qLower) && !post.slug.toLowerCase().includes(qLower)) {
        continue;
      }
      results.push({
        id: `blog:${post.slug}`,
        title: post.title,
        url: `${PUBLIC_APP_URL}${routes.bloggPost(post.slug)}`,
        kind: 'blog',
      });
      if (results.length >= 8) break;
    }
  } else if (parsed.data.kind === 'poll') {
    const { data } = await service
      .from('polls')
      .select('id, title, stortinget_issue_id')
      .ilike('title', `%${q}%`)
      .limit(8);
    for (const row of data ?? []) {
      const issueId =
        typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id.trim() : null;
      results.push({
        id: `poll:${row.id}`,
        title: String(row.title ?? 'Avstemning'),
        url: issueId
          ? `${PUBLIC_APP_URL}${routes.sak(issueId)}`
          : `${PUBLIC_APP_URL}${routes.avstemninger}`,
        kind: 'poll',
      });
    }
  } else {
    const { data } = await service
      .from('stortinget_issues')
      .select('id, title')
      .ilike('title', `%${q}%`)
      .limit(8);
    for (const row of data ?? []) {
      results.push({
        id: `sak:${row.id}`,
        title: String(row.title ?? `Sak ${row.id}`),
        url: `${PUBLIC_APP_URL}${routes.sak(String(row.id))}`,
        kind: 'sak',
      });
    }
  }

  return { status: 200, body: { results } };
}