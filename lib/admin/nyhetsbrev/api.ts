import { z } from 'zod';
import { authorizeSomeMotorGenerateRequest } from '@/lib/admin/publishing-studio/motor-auth';
import { generateWeeklyNyhetsbrevDraft } from '@/lib/admin/nyhetsbrev/generate-weekly';
import {
  approveNyhetsbrevDraft,
  getNyhetsbrevDraft,
  listNyhetsbrevHistory,
  listOpenAutoNyhetsbrevDraft,
  rejectNyhetsbrevDraft,
  updateNyhetsbrevDraftContent,
} from '@/lib/admin/nyhetsbrev/service';
import { loadNewsletterSendSettings, updateNewsletterSendSettings } from '@/lib/admin/nyhetsbrev/settings';
import { planNyhetsbrevSendAt } from '@/lib/admin/nyhetsbrev/send-plan';
import { verifyNyhetsbrevItemLinks, nyhetsbrevLinkChecksBlocking } from '@/lib/admin/nyhetsbrev/link-check';
import { createOrScheduleListmonkNewsletter } from '@/lib/admin/nyhetsbrev/listmonk-schedule';
import { renderNyhetsbrevBodyHtml } from '@/lib/admin/nyhetsbrev/build-html';
import type { NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';
import { getServiceSupabase } from '@/lib/supabase';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { listPublishedBlogPosts } from '@/lib/blog/service';

const patchSchema = z.object({
  subject: z.string().min(4).max(200).optional(),
  intro_text: z.string().max(4000).optional(),
  items: z.array(z.object({}).passthrough()).optional(),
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
  confirm_late_send: z.boolean().optional(),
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
  const sendPlan = planNyhetsbrevSendAt(new Date(), settings);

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
  );
  if (!updated.ok) return { status: 409, body: { error: updated.error } };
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

  const draft = await getNyhetsbrevDraft(id);
  if (!draft?.weeklySources) return { status: 404, body: { error: 'Fant ikke utkastet.' } };

  const settings = await loadNewsletterSendSettings();
  const sendPlan = planNyhetsbrevSendAt(new Date(), settings);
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

  const bodyHtml = renderNyhetsbrevBodyHtml({
    introText: draft.introText,
    blocks: draft.weeklySources.blocks,
    items: draft.items,
  });

  const linkChecks = await verifyNyhetsbrevItemLinks(draft.items);
  const broken = nyhetsbrevLinkChecksBlocking(linkChecks);
  if (broken.length > 0) {
    return { status: 409, body: { error: 'Minst én lenke er utilgjengelig.', brokenLinks: broken } };
  }

  const listmonk = await createOrScheduleListmonkNewsletter({
    existingCampaignRef: draft.listmonkCampaignRef,
    name: draft.draftName || draft.subject,
    subject: draft.subject,
    bodyHtml,
    scheduledAtIso: sendPlan.scheduledAtIso,
  });
  if (!listmonk.ok) {
    return { status: listmonk.status, body: { error: listmonk.error } };
  }

  const ok = await approveNyhetsbrevDraft({
    id,
    actorUserId: auth.userId,
    scheduledAtIso: sendPlan.scheduledAtIso,
    listmonkCampaignRef: String(listmonk.campaignId),
  });
  if (!ok) return { status: 500, body: { error: 'Kunne ikke lagre godkjenning.' } };

  return { status: 200, body: { ok: true, sendPlan, campaignId: listmonk.campaignId } };
}

export async function handleNyhetsbrevRejectPost(
  id: string,
  requireAdmin: AdminGate,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { status: auth.status, body: { error: auth.error } };
  const ok = await rejectNyhetsbrevDraft(id, auth.userId);
  if (!ok) return { status: 500, body: { error: 'Kunne ikke avvise utkastet.' } };
  return { status: 200, body: { ok: true } };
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