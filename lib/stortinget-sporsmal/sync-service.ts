import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  stortingetSporsmalSyncItemToRow,
  type StortingetSporsmalSyncItem,
} from '@/lib/stortinget-sporsmal/ops-schema';
import { getServiceSupabase } from '@/lib/supabase';

export type UpsertStortingetSporsmalResult =
  | { ok: true; upserted: number; skipped: number }
  | { ok: false; error: string; status: number };

function dedupeBatchItems(items: StortingetSporsmalSyncItem[]): {
  unique: StortingetSporsmalSyncItem[];
  skipped: number;
} {
  const seen = new Set<number>();
  const unique: StortingetSporsmalSyncItem[] = [];
  let skipped = 0;
  for (const item of items) {
    if (seen.has(item.id)) {
      skipped += 1;
      continue;
    }
    seen.add(item.id);
    unique.push(item);
  }
  return { unique, skipped };
}

export async function upsertStortingetSporsmalBatch(
  items: StortingetSporsmalSyncItem[],
): Promise<UpsertStortingetSporsmalResult> {
  const { unique, skipped: duplicateSkipped } = dedupeBatchItems(items);
  if (unique.length === 0) {
    return { ok: true, upserted: 0, skipped: duplicateSkipped };
  }

  const now = new Date().toISOString();
  const rows = unique.map((item) => stortingetSporsmalSyncItemToRow(item, now));

  const service = getServiceSupabase();
  const { error } = await service.from('stortinget_sporsmal').upsert(rows, {
    onConflict: 'id',
  });

  if (error) {
    logPostgrestError('[stortinget/sporsmal-sync] upsert', error);
    return { ok: false, error: 'Kunne ikke lagre spørsmål i databasen', status: 500 };
  }

  return { ok: true, upserted: unique.length, skipped: duplicateSkipped };
}