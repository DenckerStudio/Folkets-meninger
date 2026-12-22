import {
  mapPartyPromiseToMeiliDocument,
  type PartyPromiseMeiliRow,
} from '@/lib/meilisearch/map-party-promise';
import { fetchAllSupabaseRowsById } from '@/lib/meilisearch/supabase-paginated-fetch';
import type { MeiliCrossSearchDocument } from '@/lib/meilisearch/types';
import type { SupabaseClient } from '@supabase/supabase-js';

export type ServiceSupabase = Pick<SupabaseClient, 'from'>;

export async function loadTableRowsById<T>(
  service: ServiceSupabase,
  table: string,
  select: string,
): Promise<{ rows: T[]; error: { message?: string; code?: string } | null }> {
  return fetchAllSupabaseRowsById<T>(async (offset, pageSize) => {
    const { data, error } = await service
      .from(table)
      .select(select)
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    return { data: data as T[] | null, error };
  });
}

function mapPartyPromiseRows(rows: PartyPromiseMeiliRow[]): MeiliCrossSearchDocument[] {
  return rows.map((row) =>
    mapPartyPromiseToMeiliDocument({
      ...row,
      topic_tags: Array.isArray(row.topic_tags)
        ? row.topic_tags.filter((t): t is string => typeof t === 'string')
        : [],
      chapter: row.chapter ?? null,
      summary: row.summary ?? null,
    }),
  );
}

/** Brukes av `loadPartyPromiseMeiliDocuments` — paginerer over PostgREST-grensen (1000 rader). */
export async function loadPartyPromiseMeiliDocumentsFromSupabase(
  service: ServiceSupabase,
): Promise<MeiliCrossSearchDocument[]> {
  const { rows, error } = await loadTableRowsById<PartyPromiseMeiliRow>(
    service,
    'party_promises',
    'id, party_code, party_name, period, program_title, source_url, chapter, topic_tags, promise_text, summary, created_at',
  );

  if (error && rows.length === 0) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code !== '42P01') {
      console.warn('[meilisearch] party_promises load failed', error?.message);
    }
    return [];
  }

  if (error) {
    console.warn('[meilisearch] party_promises load partial after error', error?.message);
  }

  return mapPartyPromiseRows(rows);
}