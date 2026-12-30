import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { NyhetsbrevDraftItem, NyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/types';
import { renderNyhetsbrevBodyHtml } from '@/lib/admin/nyhetsbrev/build-html';
import { parseNyhetsbrevItems, parseNyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/parse';

const NEWSLETTER_SELECT =
  'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at';

export type NyhetsbrevDraftRow = {
  id: string;
  workflowStatus: string;
  draftName: string;
  subject: string;
  preheader: string;
  introText: string;
  bodyHtml: string;
  weeklySources: NyhetsbrevWeeklySources | null;
  items: NyhetsbrevDraftItem[];
  scheduledAt: string | null;
  listmonkCampaignRef: string | null;
  generationFingerprint: string | null;
  createdAt: string;
  updatedAt: string;
};

function parseRow(raw: Record<string, unknown>): NyhetsbrevDraftRow {
  return {
    id: String(raw.id),
    workflowStatus: String(raw.workflow_status ?? 'draft'),
    draftName: String(raw.draft_name ?? ''),
    subject: String(raw.subject ?? ''),
    preheader: String(raw.preheader ?? ''),
    introText: String(raw.intro_text ?? ''),
    bodyHtml: String(raw.body_html ?? ''),
    weeklySources: parseNyhetsbrevWeeklySources(raw.weekly_sources),
    items: parseNyhetsbrevItems(raw.items),
    scheduledAt: typeof raw.scheduled_at === 'string' ? raw.scheduled_at : null,
    listmonkCampaignRef:
      typeof raw.listmonk_campaign_ref === 'string' ? raw.listmonk_campaign_ref : null,
    generationFingerprint:
      typeof raw.generation_fingerprint === 'string' ? raw.generation_fingerprint : null,
    createdAt: String(raw.created_at ?? ''),
    updatedAt: String(raw.updated_at ?? ''),
  };
}

export async function findNyhetsbrevDraftByFingerprint(
  fingerprint: string,
): Promise<NyhetsbrevDraftRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('generation_fingerprint', fingerprint)
    .neq('workflow_status', 'avvist')
    .maybeSingle();
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] fingerprint lookup', error);
    return null;
  }
  return data ? parseRow(data as Record<string, unknown>) : null;
}

export async function insertNyhetsbrevAutoDraft(input: {
  fingerprint: string;
  draftName: string;
  subject: string;
  preheader: string;
  introText: string;
  bodyHtml: string;
  items: NyhetsbrevDraftItem[];
  weeklySources: NyhetsbrevWeeklySources;
  internalFactReceipt: Record<string, unknown>;
}): Promise<{ ok: true; draftId: string } | { ok: false; error?: string }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .insert({
      draft_name: input.draftName,
      subject: input.subject,
      preheader: input.preheader,
      intro_text: input.introText,
      body_html: input.bodyHtml,
      items: input.items,
      weekly_sources: input.weeklySources,
      generation_fingerprint: input.fingerprint,
      internal_fact_receipt: input.internalFactReceipt,
      workflow_status: 'til_godkjenning',
    })
    .select('id')
    .single();

  if (error) {
    logPostgrestError('[admin/nyhetsbrev] insert auto draft', error);
    return { ok: false, error: error.message };
  }
  return { ok: true, draftId: String(data.id) };
}

export async function getNyhetsbrevDraft(id: string): Promise<NyhetsbrevDraftRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] read draft', error);
    return null;
  }
  return data ? parseRow(data as Record<string, unknown>) : null;
}

export async function listOpenAutoNyhetsbrevDraft(): Promise<NyhetsbrevDraftRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .in('workflow_status', ['til_godkjenning', 'draft', 'godkjent'])
    .like('generation_fingerprint', 'weekly_newsletter:auto-v2:%')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] list open', error);
    return null;
  }
  if (!data) return null;
  const row = parseRow(data as Record<string, unknown>);
  if (!row.weeklySources) return null;
  return row;
}

export async function listNyhetsbrevHistory(limit = 20): Promise<NyhetsbrevDraftRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .like('generation_fingerprint', 'weekly_newsletter:auto-v2:%')
    .order('updated_at', { ascending: false })
    .limit(limit);
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] history', error);
    return [];
  }
  return (data ?? [])
    .map((row) => parseRow(row as Record<string, unknown>))
    .filter((row) => row.weeklySources != null);
}

export async function updateNyhetsbrevDraftContent(
  id: string,
  patch: {
    subject?: string;
    introText?: string;
    items?: NyhetsbrevDraftItem[];
    weeklySources?: NyhetsbrevWeeklySources;
    bodyHtml?: string;
  },
  actorUserId: string,
): Promise<{ ok: true; row: NyhetsbrevDraftRow } | { ok: false; error: string }> {
  const existing = await getNyhetsbrevDraft(id);
  if (!existing?.weeklySources) {
    return { ok: false, error: 'Fant ikke nyhetsbrev-utkastet.' };
  }
  if (!['til_godkjenning', 'draft'].includes(existing.workflowStatus)) {
    return { ok: false, error: 'Utkastet kan ikke redigeres i denne statusen.' };
  }

  const items = patch.items ?? existing.items;
  const weeklySources = patch.weeklySources ?? existing.weeklySources;
  const bodyHtml =
    patch.bodyHtml ??
    renderNyhetsbrevBodyHtml({
      introText: patch.introText ?? existing.introText,
      blocks: weeklySources.blocks,
      items,
    });

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .update({
      subject: patch.subject ?? existing.subject,
      intro_text: patch.introText ?? existing.introText,
      items,
      weekly_sources: weeklySources,
      body_html: bodyHtml,
      updated_by: actorUserId,
    })
    .eq('id', id)
    .select(NEWSLETTER_SELECT)
    .maybeSingle();

  if (error || !data) {
    logPostgrestError('[admin/nyhetsbrev] update content', error);
    return { ok: false, error: 'Kunne ikke lagre endringer.' };
  }
  return { ok: true, row: parseRow(data as Record<string, unknown>) };
}

export async function rejectNyhetsbrevDraft(id: string, actorUserId: string): Promise<boolean> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('publishing_newsletter_drafts')
    .update({ workflow_status: 'avvist', updated_by: actorUserId })
    .eq('id', id);
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] reject', error);
    return false;
  }
  return true;
}

export async function approveNyhetsbrevDraft(input: {
  id: string;
  actorUserId: string;
  scheduledAtIso: string;
  listmonkCampaignRef: string;
}): Promise<boolean> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('publishing_newsletter_drafts')
    .update({
      workflow_status: 'scheduled',
      scheduled_at: input.scheduledAtIso,
      listmonk_campaign_ref: input.listmonkCampaignRef,
      updated_by: input.actorUserId,
    })
    .eq('id', input.id);
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] approve', error);
    return false;
  }
  return true;
}
