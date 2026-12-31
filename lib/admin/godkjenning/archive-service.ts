import 'server-only';

import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  autoArchiveReasonForDays,
  GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS_KEY,
  parseGodkjenningQueueAutoArchiveDays,
} from '@/lib/admin/godkjenning/queue-settings';
import { parseEditorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { getServiceSupabase } from '@/lib/supabase';

export type GodkjenningQueueArchiveRow = {
  id: string;
  itemKey: string;
  contentType: string;
  contentId: string;
  archivedAt: string;
  archivedReason: string;
  titleSnapshot: string | null;
  autoArchived: boolean;
  restoredAt: string | null;
};

export async function getGodkjenningQueueAutoArchiveDays(): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return parseGodkjenningQueueAutoArchiveDays(null);
  }
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('admin_hub_settings')
    .select('value')
    .eq('key', GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS_KEY)
    .maybeSingle();

  if (error) {
    logPostgrestError('[godkjenning/archive] settings', error);
    return parseGodkjenningQueueAutoArchiveDays(null);
  }
  return parseGodkjenningQueueAutoArchiveDays(data?.value);
}

/** Siste gjenopprettelsestid per utkastnøkkel (kun rader med restored_at). */
export async function loadLastRestoredAtByItemKey(): Promise<Map<string, string>> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return new Map();
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .select('item_key, restored_at')
    .not('restored_at', 'is', null);

  if (error) {
    logPostgrestError('[godkjenning/archive] restored_at', error);
    return new Map();
  }

  const out = new Map<string, string>();
  for (const row of data ?? []) {
    const key = String(row.item_key);
    const restored = String(row.restored_at);
    const prev = out.get(key);
    if (!prev || Date.parse(restored) > Date.parse(prev)) {
      out.set(key, restored);
    }
  }
  return out;
}

export async function loadActiveGodkjenningArchiveKeys(): Promise<Set<string>> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return new Set();
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .select('item_key')
    .is('restored_at', null);

  if (error) {
    logPostgrestError('[godkjenning/archive] active keys', error);
    return new Set();
  }
  return new Set((data ?? []).map((row) => String(row.item_key)));
}

export async function archiveGodkjenningQueueItem(input: {
  itemKey: string;
  reason: string;
  autoArchived?: boolean;
  titleSnapshot?: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const parsed = parseEditorialQueueItemKey(input.itemKey);
  if (!parsed) return { ok: false, error: 'Ugyldig utkastnøkkel.' };
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, error: 'Database er ikke tilgjengelig.' };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .insert({
      item_key: input.itemKey,
      content_type: parsed.contentType,
      content_id: parsed.contentId,
      archived_reason: input.reason.trim() || 'arkivert',
      title_snapshot: input.titleSnapshot?.trim() || null,
      auto_archived: input.autoArchived === true,
    })
    .select('id')
    .single();

  if (error) {
    logPostgrestError('[godkjenning/archive] insert', error);
    return { ok: false, error: 'Kunne ikke arkivere utkastet.' };
  }

  await applySourceArchiveSideEffects(parsed.contentType, parsed.contentId, input.reason);
  return { ok: true, id: String(data.id) };
}

export async function restoreGodkjenningQueueArchive(
  itemKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, error: 'Database er ikke tilgjengelig.' };
  }
  const service = getServiceSupabase();
  const now = new Date().toISOString();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .update({ restored_at: now })
    .eq('item_key', itemKey)
    .is('restored_at', null)
    .select('id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[godkjenning/archive] restore', error);
    return { ok: false, error: 'Kunne ikke gjenopprette utkastet.' };
  }
  if (!data) return { ok: false, error: 'Fant ingen aktiv arkivering.' };

  const parsed = parseEditorialQueueItemKey(itemKey);
  if (parsed) {
    await clearSourceArchiveSideEffects(parsed.contentType, parsed.contentId);
  }
  return { ok: true };
}

export async function listArchivedGodkjenningQueueItems(limit = 80): Promise<GodkjenningQueueArchiveRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .select(
      'id, item_key, content_type, content_id, archived_at, archived_reason, title_snapshot, auto_archived, restored_at',
    )
    .is('restored_at', null)
    .order('archived_at', { ascending: false })
    .limit(limit);

  if (error) {
    logPostgrestError('[godkjenning/archive] list', error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    itemKey: String(row.item_key),
    contentType: String(row.content_type),
    contentId: String(row.content_id),
    archivedAt: String(row.archived_at),
    archivedReason: String(row.archived_reason),
    titleSnapshot: row.title_snapshot ? String(row.title_snapshot) : null,
    autoArchived: row.auto_archived === true,
    restoredAt: row.restored_at ? String(row.restored_at) : null,
  }));
}

async function applySourceArchiveSideEffects(
  contentType: string,
  contentId: string,
  reason: string,
): Promise<void> {
  const service = getServiceSupabase();
  const now = new Date().toISOString();
  if (contentType === 'some-utkast') {
    await service
      .from('publishing_some_drafts')
      .update({
        workflow_status: 'arkivert',
        queue_archived_at: now,
        queue_archived_reason: reason,
      })
      .eq('id', contentId)
      .in('workflow_status', ['til_godkjenning', 'draft', 'scheduled']);
  } else if (contentType === 'nyhetsbrev-utkast') {
    await service
      .from('publishing_newsletter_drafts')
      .update({
        workflow_status: 'arkivert',
        queue_archived_at: now,
        queue_archived_reason: reason,
      })
      .eq('id', contentId)
      .in('workflow_status', ['til_godkjenning', 'draft', 'scheduled']);
  }
}

async function clearSourceArchiveSideEffects(contentType: string, contentId: string): Promise<void> {
  const service = getServiceSupabase();
  if (contentType === 'some-utkast') {
    await service
      .from('publishing_some_drafts')
      .update({
        workflow_status: 'til_godkjenning',
        queue_archived_at: null,
        queue_archived_reason: null,
      })
      .eq('id', contentId)
      .eq('workflow_status', 'arkivert');
  } else if (contentType === 'nyhetsbrev-utkast') {
    await service
      .from('publishing_newsletter_drafts')
      .update({
        workflow_status: 'til_godkjenning',
        queue_archived_at: null,
        queue_archived_reason: null,
      })
      .eq('id', contentId)
      .eq('workflow_status', 'arkivert');
  }
}

export async function runGodkjenningQueueAutoArchive(
  itemKeys: string[],
  archiveDays: number,
): Promise<{ archivedCount: number; archivedKeys: string[] }> {
  const reason = autoArchiveReasonForDays(archiveDays);
  const archivedKeys: string[] = [];
  for (const itemKey of itemKeys) {
    const result = await archiveGodkjenningQueueItem({
      itemKey,
      reason,
      autoArchived: true,
    });
    if (result.ok) archivedKeys.push(itemKey);
  }
  return { archivedCount: archivedKeys.length, archivedKeys };
}