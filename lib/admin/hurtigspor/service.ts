import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { buildHurtigsporDedupeKey } from '@/lib/admin/hurtigspor/dedupe';
import { buildHurtigsporFactReceipt } from '@/lib/admin/hurtigspor/fact-receipt';
import { buildHurtigsporContentFromSingleSource } from '@/lib/admin/hurtigspor/content/single-source-build';
import { verifyAllContentLinks } from '@/lib/admin/hurtigspor/link-verify';
import {
  appendStateLog,
  assertTransition,
  computeHeldUntilMs,
  publishingBlockedByShadowOrKill,
  shouldReleaseHeldItem,
  type StateLogEntry,
} from '@/lib/admin/hurtigspor/state-machine';
import { isHurtigsporPipelineState } from '@/lib/admin/hurtigspor/workflow-state';
import type { HurtigsporPipelineState } from '@/lib/admin/hurtigspor/types';
import type {
  HurtigsporGeneratedContent,
  HurtigsporItemRow,
  HurtigsporSettingsRow,
  HurtigsporSourceDocument,
  HurtigsporSourceKind,
} from '@/lib/admin/hurtigspor/types';
import { HURTIGSPOR_SOURCE_KINDS } from '@/lib/admin/hurtigspor/types';
import { publishHurtigsporItem } from '@/lib/admin/hurtigspor/publish';
import { notifyAdmin } from '@/lib/admin/notifications/notify';
import { getServiceSupabase } from '@/lib/supabase';
import { randomUUID } from 'node:crypto';

const ITEMS = 'hurtigspor_items';
const SETTINGS = 'hurtigspor_settings';

const ITEM_SELECT =
  'id, pipeline_state, event_kind, triggering_source, dedupe_key, source_document, matched_dedupe_sources, generated_content, internal_fact_receipt, held_until, shadow_run, stop_requested, published_at, cms_post_id, cms_slug, blog_public_url, failure_reason, skip_reason, media_benchmarks, earliest_detected_at, created_at, updated_at';

function parseSourceDocument(raw: unknown): HurtigsporSourceDocument | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as HurtigsporSourceDocument;
  if (o.schema !== 'fm-hurtigspor-source-v1') return null;
  return o;
}

function parseGenerated(raw: unknown): HurtigsporGeneratedContent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as HurtigsporGeneratedContent;
  if (o.schema !== 'fm-hurtigspor-content-v1') return null;
  return o;
}

function parseRow(raw: Record<string, unknown>): HurtigsporItemRow | null {
  const source = parseSourceDocument(raw.source_document);
  if (!source) return null;
  const stateRaw = String(raw.pipeline_state ?? 'detected');
  const pipelineState = isHurtigsporPipelineState(stateRaw) ? stateRaw : 'detected';
  return {
    id: String(raw.id),
    pipelineState,
    eventKind: source.eventKind,
    triggeringSource: source.sourceKind,
    dedupeKey: String(raw.dedupe_key ?? ''),
    sourceDocument: source,
    matchedDedupeSources: Array.isArray(raw.matched_dedupe_sources)
      ? (raw.matched_dedupe_sources as HurtigsporSourceKind[])
      : [],
    generatedContent: parseGenerated(raw.generated_content),
    internalFactReceipt:
      raw.internal_fact_receipt && typeof raw.internal_fact_receipt === 'object'
        ? (raw.internal_fact_receipt as Record<string, unknown>)
        : {},
    heldUntil: typeof raw.held_until === 'string' ? raw.held_until : null,
    shadowRun: raw.shadow_run === true,
    stopRequested: raw.stop_requested === true,
    publishedAt: typeof raw.published_at === 'string' ? raw.published_at : null,
    cmsPostId: typeof raw.cms_post_id === 'string' ? raw.cms_post_id : null,
    cmsSlug: typeof raw.cms_slug === 'string' ? raw.cms_slug : null,
    blogPublicUrl: typeof raw.blog_public_url === 'string' ? raw.blog_public_url : null,
    failureReason: typeof raw.failure_reason === 'string' ? raw.failure_reason : null,
    skipReason: typeof raw.skip_reason === 'string' ? raw.skip_reason : null,
    mediaBenchmarks: Array.isArray(raw.media_benchmarks) ? (raw.media_benchmarks as HurtigsporItemRow['mediaBenchmarks']) : [],
    earliestDetectedAt: String(raw.earliest_detected_at ?? raw.created_at ?? ''),
    createdAt: String(raw.created_at ?? ''),
    updatedAt: String(raw.updated_at ?? ''),
  };
}

export async function loadHurtigsporSettings(): Promise<HurtigsporSettingsRow> {
  const service = getServiceSupabase();
  const { data, error } = await service.from(SETTINGS).select('*').eq('id', 1).maybeSingle();
  if (error || !data) {
    return defaultSettings();
  }
  const allowlist = Array.isArray(data.source_allowlist)
    ? (data.source_allowlist as string[]).filter((s): s is HurtigsporSourceKind =>
        (HURTIGSPOR_SOURCE_KINDS as readonly string[]).includes(s),
      )
    : [...HURTIGSPOR_SOURCE_KINDS];
  return {
    shadowMode: data.shadow_mode !== false,
    killSwitch: data.kill_switch !== false,
    holdMinutes: Number(data.hold_minutes ?? 15),
    dailyCap: Number(data.daily_cap ?? 4),
    quietStartLocal: String(data.quiet_start_local ?? '23:00').slice(0, 5),
    quietEndLocal: String(data.quiet_end_local ?? '06:30').slice(0, 5),
    pollIntervalMinutes: Number(data.poll_interval_minutes ?? 5),
    sourceAllowlist: allowlist,
  };
}

export async function patchHurtigsporSettings(
  patch: Partial<HurtigsporSettingsRow>,
): Promise<HurtigsporSettingsRow> {
  const service = getServiceSupabase();
  const row: Record<string, unknown> = {};
  if (patch.shadowMode !== undefined) row.shadow_mode = patch.shadowMode;
  if (patch.killSwitch !== undefined) row.kill_switch = patch.killSwitch;
  if (patch.holdMinutes !== undefined) row.hold_minutes = patch.holdMinutes;
  if (patch.dailyCap !== undefined) row.daily_cap = patch.dailyCap;
  if (patch.quietStartLocal !== undefined) row.quiet_start_local = patch.quietStartLocal;
  if (patch.quietEndLocal !== undefined) row.quiet_end_local = patch.quietEndLocal;
  if (patch.pollIntervalMinutes !== undefined) row.poll_interval_minutes = patch.pollIntervalMinutes;
  if (patch.sourceAllowlist !== undefined) row.source_allowlist = patch.sourceAllowlist;

  const { error } = await service.from(SETTINGS).update(row).eq('id', 1);
  if (error) logPostgrestError('[hurtigspor] patch settings', error);
  return loadHurtigsporSettings();
}

function defaultSettings(): HurtigsporSettingsRow {
  return {
    shadowMode: true,
    killSwitch: true,
    holdMinutes: 15,
    dailyCap: 4,
    quietStartLocal: '23:00',
    quietEndLocal: '06:30',
    pollIntervalMinutes: 5,
    sourceAllowlist: [...HURTIGSPOR_SOURCE_KINDS],
  };
}

export async function listHurtigsporItems(limit = 100): Promise<{
  items: HurtigsporItemRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(ITEMS)
    .select(ITEM_SELECT)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    if (error.code === '42P01') return { items: [], tableMissing: true };
    logPostgrestError('[hurtigspor] list items', error);
    return { items: [], tableMissing: false };
  }
  const items = (data ?? [])
    .map((row) => parseRow(row as Record<string, unknown>))
    .filter((r): r is HurtigsporItemRow => r !== null);
  return { items, tableMissing: false };
}

export async function getHurtigsporItem(id: string): Promise<HurtigsporItemRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service.from(ITEMS).select(ITEM_SELECT).eq('id', id).maybeSingle();
  if (error || !data) return null;
  return parseRow(data as Record<string, unknown>);
}

export async function listActiveDedupeKeys(): Promise<Set<string>> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(ITEMS)
    .select('dedupe_key')
    .not('pipeline_state', 'in', '(stopped,failed)');
  if (error) return new Set();
  return new Set((data ?? []).map((r) => String(r.dedupe_key)));
}

export async function insertDetectedHurtigsporItem(doc: HurtigsporSourceDocument): Promise<{
  inserted: boolean;
  id?: string;
  reason?: string;
}> {
  const dedupeKey = buildHurtigsporDedupeKey(doc);
  const existing = await listActiveDedupeKeys();
  if (existing.has(dedupeKey)) {
    return { inserted: false, reason: 'dedupe' };
  }

  const service = getServiceSupabase();
  const settings = await loadHurtigsporSettings();
  if (!settings.sourceAllowlist.includes(doc.sourceKind)) {
    return { inserted: false, reason: 'source_not_allowed' };
  }

  const { data, error } = await service
    .from(ITEMS)
    .insert({
      pipeline_state: 'detected',
      event_kind: doc.eventKind,
      triggering_source: doc.sourceKind,
      dedupe_key: dedupeKey,
      source_document: doc,
      shadow_run: settings.shadowMode,
      earliest_detected_at: doc.detectedAtIso,
      state_log: [{ at: new Date().toISOString(), from: 'detected', to: 'detected', note: 'insert' }],
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') return { inserted: false, reason: 'dedupe' };
    logPostgrestError('[hurtigspor] insert', error);
    return { inserted: false, reason: 'db_error' };
  }
  return { inserted: true, id: String(data.id) };
}

export async function processHurtigsporItemThroughPipeline(
  itemId: string,
  options: { nowMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<void> {
  const nowMs = options.nowMs ?? Date.now();
  const item = await getHurtigsporItem(itemId);
  if (!item) return;
  const settings = await loadHurtigsporSettings();

  if (item.pipelineState === 'detected') {
    await advanceDetectedToGenerated(item, settings, nowMs);
    return;
  }
  if (item.pipelineState === 'generated') {
    await advanceGeneratedToChecks(item, options.fetchImpl);
    return;
  }
  if (item.pipelineState === 'checks_passed') {
    await advanceToHeld(item, settings, nowMs);
  }
}

async function advanceDetectedToGenerated(
  item: HurtigsporItemRow,
  settings: HurtigsporSettingsRow,
  nowMs: number,
): Promise<void> {
  const built = buildHurtigsporContentFromSingleSource(item.sourceDocument);
  if (!built.ok) {
    await patchItemState(item.id, 'detected', 'failed', {
      skip_reason: built.reason,
      failure_reason: built.reason,
    });
    return;
  }

  const receipt = buildHurtigsporFactReceipt({
    source: item.sourceDocument,
    content: built.content,
    verbatimCheckOk: true,
  });

  await patchItemState(item.id, 'detected', 'generated', {
    generated_content: built.content,
    internal_fact_receipt: receipt,
    shadow_run: settings.shadowMode,
  });
  await processHurtigsporItemThroughPipeline(item.id, { nowMs });
}

async function advanceGeneratedToChecks(
  item: HurtigsporItemRow,
  fetchImpl?: typeof fetch,
): Promise<void> {
  const content = item.generatedContent;
  if (!content) {
    await patchItemState(item.id, 'generated', 'failed', {
      failure_reason: 'Mangler generert innhold.',
    });
    return;
  }
  const urls = [content.primarySourceUrl, content.optionalSakUrl].filter(
    (u): u is string => Boolean(u),
  );
  const links = await verifyAllContentLinks(urls, fetchImpl);
  if (!links.ok) {
    await patchItemState(item.id, 'generated', 'failed', {
      failure_reason: `Lenkesjekk feilet for ${links.url}: ${links.error}`,
    });
    return;
  }

  await patchItemState(item.id, 'generated', 'checks_passed', {
    link_checks: urls.map((url) => ({ url, ok: true })),
  });
  await processHurtigsporItemThroughPipeline(item.id);
}

async function advanceToHeld(
  item: HurtigsporItemRow,
  settings: HurtigsporSettingsRow,
  nowMs: number,
): Promise<void> {
  const heldUntilMs = computeHeldUntilMs({
    nowMs,
    holdMinutes: settings.holdMinutes,
    quietStart: settings.quietStartLocal,
    quietEnd: settings.quietEndLocal,
  });

  await patchItemState(item.id, 'checks_passed', 'held', {
    held_until: new Date(heldUntilMs).toISOString(),
    shadow_run: settings.shadowMode,
  });

  if (settings.shadowMode) {
    return;
  }

  const title = item.generatedContent?.blogTitle ?? item.sourceDocument.title;
  await notifyAdmin({
    type: 'approval',
    severity: 'info',
    title: `Publiseres om ${settings.holdMinutes} min: ${title.slice(0, 80)}`,
    body: 'Hurtigspor har en post klar. Du kan stoppe eller publisere nå i fm-admin.',
    url: `/dashboard/admin/innhold/hurtigspor?item=${item.id}`,
  });
}

export async function tickHurtigsporHeldItems(options: {
  nowMs?: number;
  fetchImpl?: typeof fetch;
} = {}): Promise<{ published: number; stopped: number }> {
  const nowMs = options.nowMs ?? Date.now();
  const settings = await loadHurtigsporSettings();
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(ITEMS)
    .select(ITEM_SELECT)
    .eq('pipeline_state', 'held')
    .limit(50);
  if (error) return { published: 0, stopped: 0 };

  let published = 0;
  let stopped = 0;
  for (const raw of data ?? []) {
    const item = parseRow(raw as Record<string, unknown>);
    if (!item) continue;
    const action = shouldReleaseHeldItem({
      pipelineState: item.pipelineState,
      heldUntilIso: item.heldUntil,
      stopRequested: item.stopRequested,
      nowMs,
    });
    if (action === 'wait') continue;
    if (action === 'stop') {
      await patchItemState(item.id, 'held', 'stopped', {});
      stopped += 1;
      continue;
    }
    if (publishingBlockedByShadowOrKill(settings)) {
      continue;
    }
    const capOk = await respectDailyCapDb();
    if (!capOk) continue;

    const token = randomUUID();
    const locked = await claimPublishLock(item.id, token);
    if (!locked) continue;

    const content = item.generatedContent;
    if (!content) continue;
    const pub = await publishHurtigsporItem({
      content,
      factReceiptText: JSON.stringify(item.internalFactReceipt, null, 2),
    });
    if (!pub.ok) {
      await patchItemState(item.id, 'held', 'failed', {
        failure_reason: pub.error,
        publish_lock_token: null,
      });
      continue;
    }
    await patchItemState(item.id, 'held', 'published', {
      published_at: new Date().toISOString(),
      cms_post_id: pub.cmsPostId,
      cms_slug: pub.cmsSlug,
      blog_public_url: pub.blogPublicUrl,
      postiz_refs: pub.postiz,
      publish_lock_token: null,
    });
    published += 1;
  }
  return { published, stopped };
}

async function respectDailyCapDb(): Promise<boolean> {
  const settings = await loadHurtigsporSettings();
  const service = getServiceSupabase();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count, error } = await service
    .from(ITEMS)
    .select('id', { count: 'exact', head: true })
    .eq('pipeline_state', 'published')
    .gte('published_at', start.toISOString());
  if (error) return false;
  return (count ?? 0) < settings.dailyCap;
}

async function claimPublishLock(itemId: string, token: string): Promise<boolean> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(ITEMS)
    .update({ publish_lock_token: token })
    .eq('id', itemId)
    .eq('pipeline_state', 'held')
    .is('publish_lock_token', null)
    .select('id')
    .maybeSingle();
  return !error && Boolean(data?.id);
}

export async function requestStopHurtigsporItem(itemId: string): Promise<boolean> {
  const service = getServiceSupabase();
  const { error } = await service
    .from(ITEMS)
    .update({ stop_requested: true })
    .eq('id', itemId)
    .eq('pipeline_state', 'held');
  return !error;
}

export async function publishHurtigsporItemNow(itemId: string): Promise<{ ok: boolean; error?: string }> {
  const settings = await loadHurtigsporSettings();
  if (settings.shadowMode) {
    return { ok: false, error: 'Skygge-modus er på — publisering er deaktivert.' };
  }
  if (settings.killSwitch) {
    return { ok: false, error: 'Kill switch er på.' };
  }
  const item = await getHurtigsporItem(itemId);
  if (!item || item.pipelineState !== 'held') {
    return { ok: false, error: 'Elementet er ikke i «holdt»-tilstand.' };
  }
  const token = randomUUID();
  const locked = await claimPublishLock(itemId, token);
  if (!locked) return { ok: false, error: 'Publisering pågår allerede.' };
  const content = item.generatedContent;
  if (!content) return { ok: false, error: 'Mangler innhold.' };
  const pub = await publishHurtigsporItem({
    content,
    factReceiptText: JSON.stringify(item.internalFactReceipt, null, 2),
  });
  if (!pub.ok) {
    await patchItemState(itemId, 'held', 'failed', { failure_reason: pub.error, publish_lock_token: null });
    return { ok: false, error: pub.error };
  }
  await patchItemState(itemId, 'held', 'published', {
    published_at: new Date().toISOString(),
    cms_post_id: pub.cmsPostId,
    cms_slug: pub.cmsSlug,
    blog_public_url: pub.blogPublicUrl,
    postiz_refs: pub.postiz,
    publish_lock_token: null,
  });
  return { ok: true };
}

async function patchItemState(
  id: string,
  from: HurtigsporPipelineState,
  to: HurtigsporPipelineState,
  patch: Record<string, unknown>,
): Promise<void> {
  assertTransition(from, to);
  const service = getServiceSupabase();
  const { data: current } = await service.from(ITEMS).select('state_log').eq('id', id).maybeSingle();
  const existingLog = Array.isArray(current?.state_log)
    ? (current.state_log as StateLogEntry[])
    : [];
  const stateLog = appendStateLog(existingLog, {
    at: new Date().toISOString(),
    from,
    to,
  });
  const { error } = await service
    .from(ITEMS)
    .update({
      pipeline_state: to,
      state_log: stateLog,
      ...patch,
    })
    .eq('id', id)
    .eq('pipeline_state', from);
  if (error) logPostgrestError('[hurtigspor] patch state', error);
}