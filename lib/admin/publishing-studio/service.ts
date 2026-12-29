import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  isPublishingSomeChannel,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  parsePublishingWorkflowStatus,
  resolveWorkflowStatus,
  type PublishingWorkflowStatus,
} from '@/lib/admin/publishing-studio/draft-state';
import { insertNewsletterHtmlBlock, renderNewsletterBlogItemBlock } from '@/lib/admin/publishing-studio/newsletter-draft-html';
import type { ClosedBlogApprovalHolding } from '@/lib/admin/publishing-studio/newsletter-holding-consume';
import {
  logHoldingConsumeFailure,
  mergeClosedHoldingItemsRaw,
  sortOpenHoldingRowsForIngest,
} from '@/lib/admin/publishing-studio/newsletter-holding-consume';
import { extractIngestBlogUrls, holdingBlogItemAlreadyInWeeklyBody } from '@/lib/admin/publishing-studio/newsletter-ingest-dedupe';
import {
  canFoldBlogHoldingIntoWeeklyIngest,
  draftHasIngestedWeeklyContent,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';
import {
  rawItemsFromNewsletterDbRow,
  rowHasNullishItems,
  type NewsletterDraftDbRow,
} from '@/lib/admin/publishing-studio/newsletter-row-read';
import { normalizeWeeklyNewsletterWeekFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';
import { dedupeRawNewsletterItems } from '@/lib/admin/publishing-studio/newsletter-items-raw';
import { parseWeeklySourcesFromStorage } from '@/lib/admin/publishing-studio/weekly-newsletter/normalize-weekly-sources';
import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';
import {
  newsletterPatchTouchesContent,
  publishingNewsletterDraftPendingStudioApproval,
  publishingSomeDraftPendingStudioApproval,
  resolvePublishingWorkflowPatch,
  somePatchTouchesContent,
} from '@/lib/admin/publishing-studio/workflow-patch';
import { validatePublishingScheduledAtPatch } from '@/lib/admin/publishing-studio/validate-publishing-schedule';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import { milestoneFromGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';
import { getServiceSupabase } from '@/lib/supabase';

export type SomeDraftRow = {
  id: string;
  channel: PublishingSomeChannel;
  workflowStatus: PublishingWorkflowStatus;
  bodyText: string;
  linkUrl: string | null;
  hashtags: string[];
  relatedKind: 'blog' | 'sak' | 'ord_vs_handling' | 'debatten' | 'search' | null;
  relatedId: string | null;
  relatedTitle: string | null;
  scheduledAt: string | null;
  postizDraftRef: string | null;
  generationFingerprint: string | null;
  autoSourceKind: string | null;
  internalFactReceipt: Record<string, unknown>;
  updatedAt: string;
  createdAt: string;
};

export type NewsletterDraftRow = {
  id: string;
  workflowStatus: PublishingWorkflowStatus;
  draftName: string;
  subject: string;
  preheader: string;
  introText: string;
  bodyHtml: string;
  weeklySources: WeeklyNewsletterSources | null;
  items: NewsletterDraftItem[];
  scheduledAt: string | null;
  listmonkCampaignRef: string | null;
  generationFingerprint: string | null;
  internalFactReceipt: Record<string, unknown>;
  updatedAt: string;
  createdAt: string;
};

export type PublishingDraftUpdateOptions = {
  allowPostizInternalSync?: boolean;
};

function isTableMissing(error: { code?: string; message?: string }): boolean {
  return error.code === '42P01' || Boolean(error.message?.includes('does not exist'));
}

export function publishingSomeDraftStorageErrorMessage(error: {
  code?: string;
  message?: string;
}): string {
  if (error.code === '23505') {
    return 'Det finnes allerede et SoMe-utkast for denne kanalen og samme generasjonsnøkkel. Bytt kanal eller opprett et nytt utkast.';
  }
  if (error.code === '23514') {
    return 'Utkastet oppfyller ikke databasens regler (sjekk kanal, kobling og status).';
  }
  if (error.code === '23503') {
    return 'Kunne ikke lagre — ugyldig brukerreferanse i utkastet.';
  }
  return 'Kunne ikke lagre SoMe-utkastet i databasen.';
}

function parseSomeRow(raw: Record<string, unknown>): SomeDraftRow | null {
  const channel = String(raw.channel ?? '');
  if (!isPublishingSomeChannel(channel)) return null;
  const hashtagsRaw = raw.hashtags;
  const hashtags = Array.isArray(hashtagsRaw)
    ? hashtagsRaw.filter((tag): tag is string => typeof tag === 'string')
    : [];

  const relatedKindRaw = raw.related_kind;
  const relatedKind =
    relatedKindRaw === 'blog' ||
    relatedKindRaw === 'sak' ||
    relatedKindRaw === 'ord_vs_handling' ||
    relatedKindRaw === 'debatten' ||
    relatedKindRaw === 'search'
      ? relatedKindRaw
      : null;

  const factRaw = raw.internal_fact_receipt;
  const internalFactReceipt =
    factRaw && typeof factRaw === 'object' && !Array.isArray(factRaw)
      ? (factRaw as Record<string, unknown>)
      : {};

  return {
    id: String(raw.id),
    channel,
    workflowStatus: parsePublishingWorkflowStatus(String(raw.workflow_status ?? 'draft')),
    bodyText: String(raw.body_text ?? ''),
    linkUrl: typeof raw.link_url === 'string' ? raw.link_url : null,
    hashtags,
    relatedKind,
    relatedId: typeof raw.related_id === 'string' ? raw.related_id : null,
    relatedTitle: typeof raw.related_title === 'string' ? raw.related_title : null,
    scheduledAt: typeof raw.scheduled_at === 'string' ? raw.scheduled_at : null,
    postizDraftRef: typeof raw.postiz_draft_ref === 'string' ? raw.postiz_draft_ref : null,
    generationFingerprint:
      typeof raw.generation_fingerprint === 'string' ? raw.generation_fingerprint : null,
    autoSourceKind: typeof raw.auto_source_kind === 'string' ? raw.auto_source_kind : null,
    internalFactReceipt,
    updatedAt: String(raw.updated_at ?? ''),
    createdAt: String(raw.created_at ?? ''),
  };
}

function parseNewsletterItems(raw: unknown): NewsletterDraftItem[] {
  if (!Array.isArray(raw)) return [];
  const items: NewsletterDraftItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const kind =
      row.kind === 'blog' || row.kind === 'sak' || row.kind === 'custom' ? row.kind : null;
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    const url = typeof row.url === 'string' ? row.url.trim() : '';
    if (!id || !kind || !title || !url) continue;
    items.push({
      id,
      kind,
      title,
      url,
      teaser: typeof row.teaser === 'string' ? row.teaser : null,
      eventDate: typeof row.eventDate === 'string' ? row.eventDate : null,
    });
  }
  return items;
}

function parseWeeklySources(raw: unknown): WeeklyNewsletterSources | null {
  return parseWeeklySourcesFromStorage(raw);
}

function parseNewsletterRow(raw: Record<string, unknown>): NewsletterDraftRow {
  const factRaw = raw.internal_fact_receipt;
  const internalFactReceipt =
    factRaw && typeof factRaw === 'object' && !Array.isArray(factRaw)
      ? (factRaw as Record<string, unknown>)
      : {};

  return {
    id: String(raw.id),
    workflowStatus: parsePublishingWorkflowStatus(String(raw.workflow_status ?? 'draft')),
    draftName: typeof raw.draft_name === 'string' ? raw.draft_name : '',
    subject: String(raw.subject ?? ''),
    preheader: String(raw.preheader ?? ''),
    introText: String(raw.intro_text ?? ''),
    bodyHtml: typeof raw.body_html === 'string' ? raw.body_html : '',
    weeklySources: parseWeeklySources(raw.weekly_sources),
    items: parseNewsletterItems(raw.items),
    scheduledAt: typeof raw.scheduled_at === 'string' ? raw.scheduled_at : null,
    listmonkCampaignRef:
      typeof raw.listmonk_campaign_ref === 'string' ? raw.listmonk_campaign_ref : null,
    generationFingerprint:
      typeof raw.generation_fingerprint === 'string' ? raw.generation_fingerprint : null,
    internalFactReceipt,
    updatedAt: String(raw.updated_at ?? ''),
    createdAt: String(raw.created_at ?? ''),
  };
}

const SOME_SELECT =
  'id, channel, workflow_status, body_text, link_url, hashtags, related_kind, related_id, related_title, scheduled_at, postiz_draft_ref, generation_fingerprint, auto_source_kind, internal_fact_receipt, created_at, updated_at';

const NEWSLETTER_SELECT =
  'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at';

export async function listSomeDraftsForAdmin(options?: {
  includeRejected?: boolean;
}): Promise<{
  drafts: SomeDraftRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  let query = service.from('publishing_some_drafts').select(SOME_SELECT);
  if (!options?.includeRejected) {
    query = query.neq('workflow_status', 'avvist');
  }
  const { data, error } = await query.order('updated_at', { ascending: false }).limit(100);

  if (error) {
    logPostgrestError('[admin/publishing-studio] list some', error);
    return { drafts: [], tableMissing: isTableMissing(error) };
  }

  const drafts = (data ?? [])
    .map((row) => parseSomeRow(row as Record<string, unknown>))
    .filter((row): row is SomeDraftRow => row !== null);
  return { drafts, tableMissing: false };
}

export async function getSomeDraftForAdmin(id: string): Promise<{
  draft: SomeDraftRow | null;
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_drafts')
    .select(SOME_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] get some', error);
    return { draft: null, tableMissing: isTableMissing(error) };
  }
  if (!data) return { draft: null, tableMissing: false };
  const draft = parseSomeRow(data as Record<string, unknown>);
  return { draft, tableMissing: false };
}

export async function createSomeDraftForAdmin(
  input: Record<string, unknown>,
  actorUserId: string,
): Promise<{ draft: SomeDraftRow | null; tableMissing: boolean; error?: string }> {
  const scheduleCheck = validatePublishingScheduledAtPatch({
    existingScheduledAt: null,
    patchScheduledAt: input.scheduled_at,
  });
  if (!scheduleCheck.ok) {
    return { draft: null, tableMissing: false, error: scheduleCheck.error };
  }

  const workflowStatus = resolveWorkflowStatus({
    workflowStatus: parsePublishingWorkflowStatus(String(input.workflow_status ?? 'draft')),
    scheduledAt: typeof input.scheduled_at === 'string' ? input.scheduled_at : null,
  });

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_drafts')
    .insert({
      channel: input.channel,
      body_text: input.body_text ?? '',
      link_url: input.link_url ?? null,
      hashtags: input.hashtags ?? [],
      related_kind: input.related_kind ?? null,
      related_id: input.related_id ?? null,
      related_title: input.related_title ?? null,
      workflow_status: workflowStatus,
      scheduled_at: input.scheduled_at ?? null,
      created_by: actorUserId,
      updated_by: actorUserId,
    })
    .select(SOME_SELECT)
    .single();

  if (error) {
    logPostgrestError('[admin/publishing-studio] create some', error);
    if (isTableMissing(error)) {
      return { draft: null, tableMissing: true };
    }
    return { draft: null, tableMissing: false, error: publishingSomeDraftStorageErrorMessage(error) };
  }

  const draft = parseSomeRow(data as Record<string, unknown>);
  if (!draft) {
    return {
      draft: null,
      tableMissing: false,
      error: 'Kunne ikke lese det lagrede utkastet fra databasen.',
    };
  }
  return { draft, tableMissing: false };
}

export async function updateSomeDraftForAdmin(
  id: string,
  patch: Record<string, unknown>,
  actorUserId: string,
  options?: PublishingDraftUpdateOptions,
): Promise<{ draft: SomeDraftRow | null; tableMissing: boolean; error?: string }> {
  const existing = await getSomeDraftForAdmin(id);
  if (existing.tableMissing) return { draft: null, tableMissing: true };
  if (!existing.draft) return { draft: null, tableMissing: false };

  const scheduleCheck = validatePublishingScheduledAtPatch({
    existingScheduledAt: existing.draft.scheduledAt,
    patchScheduledAt: patch.scheduled_at,
  });
  if (!scheduleCheck.ok) {
    return { draft: null, tableMissing: false, error: scheduleCheck.error };
  }

  const workflowResolved = resolvePublishingWorkflowPatch({
    existing: existing.draft.workflowStatus,
    patch,
    touchesContent: somePatchTouchesContent(patch),
    allowPostizInternalSync: options?.allowPostizInternalSync,
    pendingStudioApproval: publishingSomeDraftPendingStudioApproval(existing.draft),
  });
  if (!workflowResolved.ok) {
    return { draft: null, tableMissing: false, error: workflowResolved.error };
  }

  const updatePayload: Record<string, unknown> = {
    updated_by: actorUserId,
    workflow_status: workflowResolved.workflowStatus,
  };

  for (const key of [
    'channel',
    'body_text',
    'link_url',
    'hashtags',
    'related_kind',
    'related_id',
    'related_title',
    'scheduled_at',
    'postiz_draft_ref',
  ] as const) {
    if (patch[key] !== undefined) {
      updatePayload[key] = patch[key];
    }
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_drafts')
    .update(updatePayload)
    .eq('id', id)
    .select(SOME_SELECT)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] update some', error);
    if (isTableMissing(error)) {
      return { draft: null, tableMissing: true };
    }
    return { draft: null, tableMissing: false, error: publishingSomeDraftStorageErrorMessage(error) };
  }
  if (!data) {
    return { draft: null, tableMissing: false, error: 'SoMe-utkastet ble ikke funnet.' };
  }
  const draft = parseSomeRow(data as Record<string, unknown>);
  if (!draft) {
    return {
      draft: null,
      tableMissing: false,
      error: 'Kunne ikke lese det oppdaterte utkastet fra databasen.',
    };
  }
  return { draft, tableMissing: false };
}

export async function listActiveSomeDraftMilestonesForSak(
  channel: string,
  issueId: string,
): Promise<{
  milestones: string[];
  entries: Array<{ generationFingerprint: string | null }>;
  tableMissing: boolean;
}> {
  const normalizedId = issueId.trim();
  if (!normalizedId || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { milestones: [], entries: [], tableMissing: false };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_drafts')
    .select('generation_fingerprint')
    .eq('channel', channel)
    .neq('workflow_status', 'avvist')
    .or(`related_id.eq.${normalizedId},generation_fingerprint.like.sak:${normalizedId}:%`);

  if (error) {
    logPostgrestError('[admin/publishing-studio] sak dedup some', error);
    return { milestones: [], entries: [], tableMissing: isTableMissing(error) };
  }

  const entries = (data ?? []).map((row) => ({
    generationFingerprint:
      typeof row.generation_fingerprint === 'string' ? row.generation_fingerprint : null,
  }));

  const milestones = [
    ...new Set(
      entries
        .map((e) => milestoneFromGenerationFingerprint(e.generationFingerprint))
        .filter((m): m is string => Boolean(m)),
    ),
  ];

  return { milestones, entries, tableMissing: false };
}

export async function hasActiveSomeDraftFingerprint(
  channel: string,
  fingerprint: string,
): Promise<{ exists: boolean; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_drafts')
    .select('id')
    .eq('channel', channel)
    .eq('generation_fingerprint', fingerprint)
    .neq('workflow_status', 'avvist')
    .limit(1)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] dedup some', error);
    return { exists: false, tableMissing: isTableMissing(error) };
  }
  return { exists: Boolean(data), tableMissing: false };
}

export async function createAutoSomeDraftIfAbsent(
  input: Record<string, unknown>,
  actorUserId: string | null,
): Promise<{
  status: 'created' | 'duplicate' | 'error';
  draft: SomeDraftRow | null;
  tableMissing: boolean;
  error?: string;
}> {
  const service = getServiceSupabase();
  const insertPayload = {
    channel: input.channel,
    body_text: input.body_text ?? '',
    link_url: input.link_url ?? null,
    hashtags: input.hashtags ?? [],
    related_kind: input.related_kind ?? null,
    related_id: input.related_id ?? null,
    related_title: input.related_title ?? null,
    workflow_status: 'til_godkjenning',
    scheduled_at: null,
    generation_fingerprint: input.generation_fingerprint ?? null,
    auto_source_kind: input.auto_source_kind ?? null,
    internal_fact_receipt: input.internal_fact_receipt ?? {},
    created_by: actorUserId,
    updated_by: actorUserId,
  };

  const { data, error } = await service
    .from('publishing_some_drafts')
    .insert(insertPayload)
    .select(SOME_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') {
      return { status: 'duplicate', draft: null, tableMissing: false };
    }
    logPostgrestError('[admin/publishing-studio] auto create some', error);
    return {
      status: 'error',
      draft: null,
      tableMissing: isTableMissing(error),
      error: error.message,
    };
  }

  const draft = parseSomeRow(data as Record<string, unknown>);
  if (!draft) {
    return { status: 'error', draft: null, tableMissing: false, error: 'Parse feilet' };
  }
  return { status: 'created', draft, tableMissing: false };
}

export async function listNewsletterDraftsForAdmin(): Promise<{
  drafts: NewsletterDraftRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  let query = service.from('publishing_newsletter_drafts').select(NEWSLETTER_SELECT);
  query = query.neq('workflow_status', 'avvist');
  const { data, error } = await query.order('updated_at', { ascending: false }).limit(50);

  if (error) {
    logPostgrestError('[admin/publishing-studio] list newsletter', error);
    return { drafts: [], tableMissing: isTableMissing(error) };
  }

  const drafts = (data ?? []).map((row) => parseNewsletterRow(row as Record<string, unknown>));
  return { drafts, tableMissing: false };
}

export async function getNewsletterDraftForAdmin(id: string): Promise<{
  draft: NewsletterDraftRow | null;
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] get newsletter', error);
    return { draft: null, tableMissing: isTableMissing(error) };
  }
  if (!data) return { draft: null, tableMissing: false };
  return { draft: parseNewsletterRow(data as Record<string, unknown>), tableMissing: false };
}

export async function createNewsletterDraftForAdmin(
  input: Record<string, unknown>,
  actorUserId: string,
): Promise<{ draft: NewsletterDraftRow | null; tableMissing: boolean; error?: string }> {
  const scheduleCheck = validatePublishingScheduledAtPatch({
    existingScheduledAt: null,
    patchScheduledAt: input.scheduled_at,
  });
  if (!scheduleCheck.ok) {
    return { draft: null, tableMissing: false, error: scheduleCheck.error };
  }

  const workflowStatus = resolveWorkflowStatus({
    workflowStatus: parsePublishingWorkflowStatus(String(input.workflow_status ?? 'draft')),
    scheduledAt: typeof input.scheduled_at === 'string' ? input.scheduled_at : null,
  });

  const service = getServiceSupabase();
  const insertRow: Record<string, unknown> = {
    draft_name: typeof input.draft_name === 'string' ? input.draft_name : '',
    subject: input.subject ?? '',
    preheader: input.preheader ?? '',
    intro_text: input.intro_text ?? '',
    body_html: input.body_html ?? '',
    weekly_sources: input.weekly_sources ?? {},
    items: input.items ?? [],
    workflow_status: workflowStatus,
    scheduled_at: input.scheduled_at ?? null,
    created_by: actorUserId,
    updated_by: actorUserId,
  };
  if (typeof input.generation_fingerprint === 'string' && input.generation_fingerprint.trim()) {
    insertRow.generation_fingerprint = input.generation_fingerprint.trim();
  }
  if (
    input.internal_fact_receipt &&
    typeof input.internal_fact_receipt === 'object' &&
    !Array.isArray(input.internal_fact_receipt)
  ) {
    insertRow.internal_fact_receipt = input.internal_fact_receipt;
  }

  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .insert(insertRow)
    .select(NEWSLETTER_SELECT)
    .single();

  if (error) {
    logPostgrestError('[admin/publishing-studio] create newsletter', error);
    return { draft: null, tableMissing: isTableMissing(error) };
  }

  return { draft: parseNewsletterRow(data as Record<string, unknown>), tableMissing: false };
}

export async function updateNewsletterDraftForAdmin(
  id: string,
  patch: Record<string, unknown>,
  actorUserId: string,
): Promise<{ draft: NewsletterDraftRow | null; tableMissing: boolean; error?: string }> {
  const existing = await getNewsletterDraftForAdmin(id);
  if (existing.tableMissing) return { draft: null, tableMissing: true };
  if (!existing.draft) return { draft: null, tableMissing: false };

  const scheduleCheck = validatePublishingScheduledAtPatch({
    existingScheduledAt: existing.draft.scheduledAt,
    patchScheduledAt: patch.scheduled_at,
  });
  if (!scheduleCheck.ok) {
    return { draft: null, tableMissing: false, error: scheduleCheck.error };
  }

  const workflowResolved = resolvePublishingWorkflowPatch({
    existing: existing.draft.workflowStatus,
    patch,
    touchesContent: newsletterPatchTouchesContent(patch),
    pendingStudioApproval: publishingNewsletterDraftPendingStudioApproval(existing.draft),
  });
  if (!workflowResolved.ok) {
    return { draft: null, tableMissing: false, error: workflowResolved.error };
  }

  const updatePayload: Record<string, unknown> = {
    updated_by: actorUserId,
    workflow_status: workflowResolved.workflowStatus,
  };

  for (const key of [
    'subject',
    'preheader',
    'intro_text',
    'body_html',
    'weekly_sources',
    'items',
    'scheduled_at',
    'listmonk_campaign_ref',
    'internal_fact_receipt',
  ] as const) {
    if (patch[key] !== undefined) {
      updatePayload[key] = patch[key];
    }
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .update(updatePayload)
    .eq('id', id)
    .select(NEWSLETTER_SELECT)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] update newsletter', error);
    return { draft: null, tableMissing: isTableMissing(error) };
  }
  if (!data) return { draft: null, tableMissing: false };
  return { draft: parseNewsletterRow(data as Record<string, unknown>), tableMissing: false };
}

export { normalizeWeeklyNewsletterWeekFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';

function appendHoldingBlogBlocksToWeeklyBody(
  bodyHtml: string,
  holdingItemsRaw: unknown,
  ingestBlogUrls: string[],
): string {
  let out = bodyHtml;
  if (!Array.isArray(holdingItemsRaw)) return out;
  for (const entry of holdingItemsRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as { id: string; title: string; url: string; kind: string; teaser?: string };
    if (row.kind !== 'blog') continue;
    if (
      holdingBlogItemAlreadyInWeeklyBody({
        bodyHtml: out,
        item: row,
        ingestBlogUrls,
      })
    ) {
      continue;
    }
    const block = renderNewsletterBlogItemBlock({
      id: row.id,
      kind: 'blog',
      title: row.title,
      url: row.url,
      teaser: row.teaser ?? null,
      eventDate: null,
    });
    out = insertNewsletterHtmlBlock(out, block);
  }
  return out;
}

async function listOpenBlogApprovalHoldingTargets(): Promise<
  | {
      ok: true;
      rows: Array<{
        id: string;
        updatedAt: string;
        workflowStatus: string;
        generationFingerprint: string | null;
      }>;
    }
  | { ok: false; error: string }
> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .like('generation_fingerprint', 'blog_approval_newsletter_week:%')
    .neq('workflow_status', 'avvist');

  if (error) {
    logPostgrestError('[ops/publishing-studio] list blog approval holdings', error);
    return { ok: false, error: error.message };
  }

  const eligible = (data ?? [])
    .map((row) => {
      const dbRow = row as NewsletterDraftDbRow;
      if (rowHasNullishItems(dbRow)) return null;
      const parsed = parseNewsletterRow(row as Record<string, unknown>);
      if (!canFoldBlogHoldingIntoWeeklyIngest(parsed)) return null;
      return {
        id: parsed.id,
        updatedAt: parsed.updatedAt,
        workflowStatus: parsed.workflowStatus,
        generationFingerprint: parsed.generationFingerprint,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  return { ok: true, rows: sortOpenHoldingRowsForIngest(eligible) };
}

async function closeOpenHoldingsForWeeklyIngest(): Promise<
  | { ok: true; closed: ClosedBlogApprovalHolding[]; mergedItems: unknown; warnings: string[] }
  | { ok: false; error: string; closed: ClosedBlogApprovalHolding[] }
> {
  const listing = await listOpenBlogApprovalHoldingTargets();
  if (!listing.ok) {
    return { ok: false, error: listing.error, closed: [] };
  }

  const { closeBlogApprovalHoldingForWeeklyIngest } = await import(
    '@/lib/admin/publishing-studio/newsletter-concurrency'
  );

  const closed: ClosedBlogApprovalHolding[] = [];
  const warnings: string[] = [];

  const { readNewsletterDraftWithRawById } = await import(
    '@/lib/admin/publishing-studio/newsletter-concurrency'
  );

  for (const row of listing.rows) {
    let target = {
      id: row.id,
      updatedAt: row.updatedAt,
      workflowStatus: row.workflowStatus,
    };

    let closedRow: ClosedBlogApprovalHolding | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await closeBlogApprovalHoldingForWeeklyIngest({
        target,
        weeklyDraftId: null,
      });
      if (result.ok) {
        closedRow = result.closed;
        break;
      }
      if (result.status !== 409) {
        warnings.push(`${row.id}: ${result.error}`);
        logHoldingConsumeFailure('ingest-close-skipped', `${row.id} ${result.error}`);
        break;
      }

      const reloaded = await readNewsletterDraftWithRawById(row.id);
      if (!reloaded.ok || !canFoldBlogHoldingIntoWeeklyIngest(reloaded.row)) {
        warnings.push(`${row.id}: ${result.error}`);
        logHoldingConsumeFailure('ingest-close-conflict', `${row.id} ${result.error}`);
        break;
      }
      target = {
        id: reloaded.row.id,
        updatedAt: reloaded.row.updatedAt,
        workflowStatus: reloaded.row.workflowStatus,
      };
    }

    if (closedRow) {
      closed.push(closedRow);
    }
  }

  return {
    ok: true,
    closed,
    mergedItems: dedupeRawNewsletterItems(mergeClosedHoldingItemsRaw(closed)),
    warnings,
  };
}

async function reopenHoldingsAfterFailedWeeklyIngest(
  closed: ClosedBlogApprovalHolding[],
): Promise<void> {
  const { reopenBlogApprovalHoldingAfterFailedIngest } = await import(
    '@/lib/admin/publishing-studio/newsletter-concurrency'
  );
  for (const row of closed) {
    const reopened = await reopenBlogApprovalHoldingAfterFailedIngest(row);
    if (!reopened.ok) {
      logHoldingConsumeFailure('reopen-after-failed-ingest', `${row.id} ${reopened.error ?? ''}`);
    }
  }
}

export async function ingestWeeklyNewsletterFromOps(input: {
  name: string;
  subject: string;
  preheader: string;
  bodyHtml: string;
  weeklySources: unknown;
  internalFactReceipt: Record<string, unknown>;
  weekKey: string;
}): Promise<
  | { status: 'created'; draft: NewsletterDraftRow; tableMissing: false }
  | { status: 'duplicate'; draft: NewsletterDraftRow; tableMissing: false }
  | { status: 'error'; draft: null; tableMissing: boolean; error: string }
> {
  const fingerprint = normalizeWeeklyNewsletterWeekFingerprint(input.weekKey);
  if (!fingerprint) {
    return { status: 'error', draft: null, tableMissing: false, error: 'week_key er tom.' };
  }

  const service = getServiceSupabase();

  const { data: existingRow, error: lookupError } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('generation_fingerprint', fingerprint)
    .neq('workflow_status', 'avvist')
    .maybeSingle();

  if (lookupError) {
    logPostgrestError('[ops/publishing-studio] weekly newsletter lookup', lookupError);
    return {
      status: 'error',
      draft: null,
      tableMissing: isTableMissing(lookupError),
      error: lookupError.message,
    };
  }
  if (existingRow) {
    const existing = parseNewsletterRow(existingRow as Record<string, unknown>);
    if (draftHasIngestedWeeklyContent(existing)) {
      return {
        status: 'duplicate',
        draft: existing,
        tableMissing: false,
      };
    }
  }

  const ingestBlogUrls = extractIngestBlogUrls(input.weeklySources);
  const holdingsClose = await closeOpenHoldingsForWeeklyIngest();
  if (!holdingsClose.ok) {
    return {
      status: 'error',
      draft: null,
      tableMissing: false,
      error: holdingsClose.error,
    };
  }

  const closedHoldings = holdingsClose.closed;
  const mergedItems = holdingsClose.mergedItems;
  const bodyHtml = appendHoldingBlogBlocksToWeeklyBody(
    input.bodyHtml,
    mergedItems,
    ingestBlogUrls,
  );

  if (existingRow) {
    const existing = parseNewsletterRow(existingRow as Record<string, unknown>);
    const { patchNewsletterDraftOptimistic } = await import(
      '@/lib/admin/publishing-studio/newsletter-concurrency'
    );
    const patched = await patchNewsletterDraftOptimistic({
      target: {
        id: existing.id,
        updatedAt: existing.updatedAt,
        workflowStatus: existing.workflowStatus,
      },
      actorUserId: null,
      buildPatch: (fresh) => {
        if (draftHasIngestedWeeklyContent(fresh)) return null;
        return {
          draft_name: input.name.trim(),
          subject: input.subject.trim(),
          preheader: input.preheader.trim(),
          intro_text: input.preheader.trim(),
          body_html: bodyHtml,
          weekly_sources: input.weeklySources ?? {},
          items: mergedItems,
          internal_fact_receipt: input.internalFactReceipt,
        };
      },
    });

    if (!patched.ok) {
      await reopenHoldingsAfterFailedWeeklyIngest(closedHoldings);
      const { data: raced } = await service
        .from('publishing_newsletter_drafts')
        .select(NEWSLETTER_SELECT)
        .eq('generation_fingerprint', fingerprint)
        .neq('workflow_status', 'avvist')
        .maybeSingle();
      if (raced) {
        const racedDraft = parseNewsletterRow(raced as Record<string, unknown>);
        if (draftHasIngestedWeeklyContent(racedDraft)) {
          return { status: 'duplicate', draft: racedDraft, tableMissing: false };
        }
      }
      return {
        status: 'error',
        draft: null,
        tableMissing: false,
        error: patched.error,
      };
    }

    return {
      status: 'created',
      draft: patched.draft,
      tableMissing: false,
    };
  }

  const insertPayload = {
    draft_name: input.name.trim(),
    subject: input.subject.trim(),
    preheader: input.preheader.trim(),
    intro_text: input.preheader.trim(),
    body_html: bodyHtml,
    weekly_sources: input.weeklySources ?? {},
    items: mergedItems,
    workflow_status: 'til_godkjenning',
    generation_fingerprint: fingerprint,
    internal_fact_receipt: input.internalFactReceipt,
    scheduled_at: null,
    created_by: null,
    updated_by: null,
  };

  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .insert(insertPayload)
    .select(NEWSLETTER_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') {
      const { data: raced } = await service
        .from('publishing_newsletter_drafts')
        .select(NEWSLETTER_SELECT)
        .eq('generation_fingerprint', fingerprint)
        .neq('workflow_status', 'avvist')
        .maybeSingle();
      if (raced) {
        const racedDraft = parseNewsletterRow(raced as Record<string, unknown>);
        if (draftHasIngestedWeeklyContent(racedDraft)) {
          await reopenHoldingsAfterFailedWeeklyIngest(closedHoldings);
          return {
            status: 'duplicate',
            draft: racedDraft,
            tableMissing: false,
          };
        }
      }
    }
    await reopenHoldingsAfterFailedWeeklyIngest(closedHoldings);
    logPostgrestError('[ops/publishing-studio] weekly newsletter ingest', error);
    return {
      status: 'error',
      draft: null,
      tableMissing: isTableMissing(error),
      error: error.message,
    };
  }

  const created = parseNewsletterRow(data as Record<string, unknown>);

  return {
    status: 'created',
    draft: created,
    tableMissing: false,
  };
}

export async function getNewsletterDraftByFingerprint(fingerprint: string): Promise<{
  draft: NewsletterDraftRow | null;
  itemsRaw: unknown | null;
  tableMissing: boolean;
  readError: string | null;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('generation_fingerprint', fingerprint)
    .neq('workflow_status', 'avvist')
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/publishing-studio] get newsletter by fingerprint', error);
    return {
      draft: null,
      itemsRaw: null,
      tableMissing: isTableMissing(error),
      readError: error.message,
    };
  }
  if (!data) {
    return { draft: null, itemsRaw: null, tableMissing: false, readError: null };
  }
  const dbRow = data as NewsletterDraftDbRow;
  if (rowHasNullishItems(dbRow)) {
    return {
      draft: null,
      itemsRaw: null,
      tableMissing: false,
      readError: 'Nyhetsbrev-utkast mangler items i databasen.',
    };
  }
  return {
    draft: parseNewsletterRow(data as Record<string, unknown>),
    itemsRaw: rawItemsFromNewsletterDbRow(dbRow),
    tableMissing: false,
    readError: null,
  };
}