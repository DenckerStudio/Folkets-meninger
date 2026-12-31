import 'server-only';

import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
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
    throw new Error('Mangler arkivinnstillinger');
  }
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('admin_hub_settings')
    .select('value')
    .eq('key', GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS_KEY)
    .maybeSingle();

  if (error) {
    logPostgrestError('[godkjenning/archive] settings', error);
    throw new Error('Mangler arkivinnstillinger');
  }
  return parseGodkjenningQueueAutoArchiveDays(data?.value);
}

/** Siste gjenopprettelsestid per utkastnøkkel (kun rader med restored_at). */
export async function loadLastRestoredAtByItemKey(): Promise<Map<string, string>> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new Error('Mangler arkivhistorikk');
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .select('item_key, restored_at')
    .not('restored_at', 'is', null);

  if (error) {
    logPostgrestError('[godkjenning/archive] restored_at', error);
    throw new Error('Mangler arkivhistorikk');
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
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new Error('Mangler arkivstatus');
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('godkjenning_queue_archive')
    .select('item_key')
    .is('restored_at', null);

  if (error) {
    logPostgrestError('[godkjenning/archive] active keys', error);
    throw new Error('Mangler arkivstatus');
  }
  return new Set((data ?? []).map((row) => String(row.item_key)));
}

type ChangeResult =
  | { ok: true; id: string }
  | { ok: false; error: string; status: number };

type ArchiveInput = {
  itemKey: string;
  reason: string;
  autoArchived?: boolean;
  titleSnapshot?: string | null;
  expectedAt?: string;
  lastRestoredAt?: string | null;
};

async function changeArchive(input: ArchiveInput, restore: boolean): Promise<ChangeResult> {
  const parsed = parseEditorialQueueItemKey(input.itemKey);
  if (!parsed) return { ok: false, status: 400, error: 'Ugyldig utkastnøkkel.' };
  try {
    const { data, error } = await getServiceSupabase().rpc('change_godkjenning_archive', {
      p_type: parsed.contentType,
      p_id: parsed.contentId,
      p_restore: restore,
      p_expected_at: input.expectedAt ?? null,
      p_reason: input.reason.trim() || 'arkivert',
      p_title: input.titleSnapshot?.trim() || null,
      p_auto: input.autoArchived === true,
      p_last_restored: input.lastRestoredAt ?? null,
    });
    if (!error && typeof data === 'string' && data) return { ok: true, id: data };
    switch (error?.code) {
      case '22P02':
      case '22023':
        return { ok: false, status: 400, error: 'Ugyldig utkastnøkkel.' };
      case 'PT404':
        return { ok: false, status: 404, error: 'Fant ikke utkastet eller aktiv arkivering.' };
      case '23505':
      case 'PT409':
        return { ok: false, status: 409, error: 'Utkastet eller arkivet er endret. Last køen på nytt.' };
    }
    if (error) logPostgrestError('[godkjenning/archive] rpc', error);
  } catch {
    console.error('[godkjenning/archive] RPC utilgjengelig');
  }
  return { ok: false, status: 500, error: 'Kunne ikke bekrefte arkivendringen.' };
}

export function archiveGodkjenningQueueItem(input: ArchiveInput) {
  return changeArchive(input, false);
}

export function restoreGodkjenningQueueArchive(itemKey: string, expectedAt?: string) {
  return changeArchive({ itemKey, expectedAt, reason: '' }, true);
}

export async function archiveBatch(inputs: ArchiveInput[]) {
  const archivedKeys: string[] = [];
  const failures: Array<{ itemKey: string; error: string; status: number }> = [];
  for (const input of inputs) {
    const result = await archiveGodkjenningQueueItem(input);
    if (result.ok) archivedKeys.push(input.itemKey);
    else failures.push({ itemKey: input.itemKey, error: result.error, status: result.status });
  }
  return { ok: !failures.length, archivedCount: archivedKeys.length, archivedKeys, failures };
}

export async function listArchivedGodkjenningQueueItems(limit = 80): Promise<GodkjenningQueueArchiveRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new Error('Kunne ikke lese arkivet');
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
    throw new Error('Kunne ikke lese arkivet');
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
