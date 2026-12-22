import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  escapePostgrestIlikePattern,
  normalizePartyPromisePartyCode,
  normalizePartyPromisePeriod,
  normalizePartyPromiseSearchQuery,
  parsePartyPromiseListLimit,
} from '@/lib/party-promises/list-params';
import {
  type PartyPromiseIngestRow,
  withPartyPromiseExtractedHash,
  type PartyPromiseIngestItem,
} from '@/lib/party-promises/ops-schema';
import { getServiceSupabase } from '@/lib/supabase';

export type IngestPartyPromisesResult =
  | { ok: true; inserted_or_updated: number; total: number }
  | { ok: false; error: string; status: number };

export type PartyPromiseListRow = {
  id: string;
  party_code: string;
  party_name: string;
  period: string;
  program_title: string;
  source_url: string;
  chapter: string | null;
  topic_tags: string[];
  promise_text: string;
  summary: string | null;
  page_number: number | null;
  extracted_hash: string;
  created_at: string;
  updated_at: string;
};

function dedupeByExtractedHash(items: PartyPromiseIngestItem[]): PartyPromiseIngestRow[] {
  const seen = new Set<string>();
  const unique: PartyPromiseIngestRow[] = [];
  for (const item of items) {
    const row = withPartyPromiseExtractedHash(item);
    if (seen.has(row.extracted_hash)) continue;
    seen.add(row.extracted_hash);
    unique.push(row);
  }
  return unique;
}

export async function ingestPartyPromises(
  promises: PartyPromiseIngestItem[],
): Promise<IngestPartyPromisesResult> {
  const unique = dedupeByExtractedHash(promises);
  if (unique.length === 0) {
    return { ok: true, inserted_or_updated: 0, total: 0 };
  }

  const now = new Date().toISOString();
  const rows = unique.map((item) => ({
    party_code: item.party_code,
    party_name: item.party_name,
    period: item.period,
    program_title: item.program_title,
    source_url: item.source_url,
    chapter: item.chapter?.trim() || null,
    topic_tags: item.topic_tags ?? [],
    promise_text: item.promise_text,
    summary: item.summary?.trim() || null,
    page_number: item.page_number ?? null,
    extracted_hash: item.extracted_hash,
    updated_at: now,
  }));

  const service = getServiceSupabase();
  const { error } = await service.from('party_promises').upsert(rows, {
    onConflict: 'extracted_hash',
  });

  if (error) {
    logPostgrestError('[party-promises/ingest] upsert', error);
    return { ok: false, error: 'Kunne ikke lagre partiløfter', status: 500 };
  }

  return { ok: true, inserted_or_updated: unique.length, total: promises.length };
}

export async function listPartyPromises(args: {
  party_code: string | null;
  period: string;
  q: string | null;
  limit: number;
}): Promise<PartyPromiseListRow[]> {
  const service = getServiceSupabase();
  let query = service
    .from('party_promises')
    .select(
      'id, party_code, party_name, period, program_title, source_url, chapter, topic_tags, promise_text, summary, page_number, extracted_hash, created_at, updated_at',
    )
    .eq('period', args.period)
    .order('created_at', { ascending: false })
    .limit(args.limit);

  if (args.party_code) {
    query = query.eq('party_code', args.party_code);
  }

  if (args.q) {
    const pattern = `%${escapePostgrestIlikePattern(args.q)}%`;
    const quoted = `"${pattern.replace(/"/g, '""')}"`;
    query = query.or(
      `promise_text.ilike.${quoted},summary.ilike.${quoted},chapter.ilike.${quoted}`,
    );
  }

  const { data, error } = await query;
  if (error || !data) {
    console.warn('[party-promises] list failed', error?.message);
    return [];
  }

  return (data as PartyPromiseListRow[]).map((row) => ({
    ...row,
    topic_tags: Array.isArray(row.topic_tags)
      ? row.topic_tags.filter((t): t is string => typeof t === 'string')
      : [],
  }));
}

export function parsePartyPromiseListSearchParams(searchParams: URLSearchParams): {
  ok: true;
  party_code: string | null;
  period: string;
  q: string | null;
  limit: number;
} | { ok: false; error: string } {
  const limitParsed = parsePartyPromiseListLimit(searchParams.get('limit'));
  if (!limitParsed.ok) {
    return limitParsed;
  }
  return {
    ok: true,
    party_code: normalizePartyPromisePartyCode(searchParams.get('party_code')),
    period: normalizePartyPromisePeriod(searchParams.get('period')),
    q: normalizePartyPromiseSearchQuery(searchParams.get('q')),
    limit: limitParsed.limit,
  };
}