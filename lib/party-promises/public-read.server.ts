import 'server-only';

import { getAnonSupabase } from '@/lib/supabase';
import {
  PARTY_PROMISE_DEFAULT_PERIOD,
  POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT,
} from '@/lib/party-promises/constants';
import { escapePostgrestIlikePattern } from '@/lib/party-promises/list-params';
import {
  buildSakPartyPromiseTopicFilter,
  filterPartyPromisesForSak,
} from '@/lib/party-promises/topic-match';

export type PublicPartyPromise = {
  id: string;
  party_code: string;
  party_name: string;
  program_title: string;
  source_url: string;
  chapter: string | null;
  topic_tags: string[];
  promise_text: string;
  summary: string | null;
  page_number: number | null;
};

const PUBLIC_SELECT =
  'id, party_code, party_name, period, program_title, source_url, chapter, topic_tags, promise_text, summary, page_number';

type PartyPromiseRow = {
  id: string;
  party_code: string;
  party_name: string;
  program_title: string;
  source_url: string;
  chapter: string | null;
  topic_tags: unknown;
  promise_text: string;
  summary: string | null;
  page_number: number | null;
};

function mapPublicPartyPromise(row: PartyPromiseRow): PublicPartyPromise | null {
  const promise_text = row.promise_text?.trim() ?? '';
  const program_title = row.program_title?.trim() ?? '';
  const source_url = row.source_url?.trim() ?? '';
  const party_code = row.party_code?.trim() ?? '';
  const party_name = row.party_name?.trim() ?? '';
  if (!promise_text || !program_title || !source_url || !party_code || !party_name) {
    return null;
  }
  const topic_tags = Array.isArray(row.topic_tags)
    ? row.topic_tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  return {
    id: String(row.id),
    party_code,
    party_name,
    program_title,
    source_url,
    chapter: typeof row.chapter === 'string' && row.chapter.trim() ? row.chapter.trim() : null,
    topic_tags,
    promise_text,
    summary: typeof row.summary === 'string' && row.summary.trim() ? row.summary.trim() : null,
    page_number:
      typeof row.page_number === 'number' && Number.isFinite(row.page_number)
        ? row.page_number
        : null,
  };
}

export async function loadPartyPromisesForSak(args: {
  title: string;
  tags: string[];
  category: string | null;
  limit?: number;
}): Promise<PublicPartyPromise[]> {
  const topicFilter = buildSakPartyPromiseTopicFilter(args);
  if (!topicFilter) return [];

  const limit = Math.min(Math.max(args.limit ?? 12, 1), 24);
  const supabase = getAnonSupabase();
  const pattern = `%${escapePostgrestIlikePattern(topicFilter)}%`;
  const quoted = `"${pattern.replace(/"/g, '""')}"`;

  const { data, error } = await supabase
    .from('party_promises')
    .select(PUBLIC_SELECT)
    .eq('period', PARTY_PROMISE_DEFAULT_PERIOD)
    .or(
      `promise_text.ilike.${quoted},summary.ilike.${quoted},chapter.ilike.${quoted},program_title.ilike.${quoted}`,
    )
    .order('created_at', { ascending: false })
    .limit(60);

  if (error || !data) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code !== '42P01') {
      console.warn('[party-promises/public] sak load failed', error?.message);
    }
    return [];
  }

  const mapped = (data as PartyPromiseRow[])
    .map(mapPublicPartyPromise)
    .filter((row): row is PublicPartyPromise => row !== null);

  return filterPartyPromisesForSak(mapped, { topicFilter, tags: args.tags }).slice(0, limit);
}

export async function loadPartyPromisesForPoliticianParty(
  partyCode: string | null,
  limit = POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT,
): Promise<PublicPartyPromise[]> {
  const code = partyCode?.trim() ?? '';
  if (!code) return [];

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('party_promises')
    .select(PUBLIC_SELECT)
    .eq('party_code', code)
    .eq('period', PARTY_PROMISE_DEFAULT_PERIOD)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT));

  if (error || !data) {
    const errCode = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (errCode !== '42P01') {
      console.warn('[party-promises/public] politiker load failed', error?.message);
    }
    return [];
  }

  return (data as PartyPromiseRow[])
    .map(mapPublicPartyPromise)
    .filter((row): row is PublicPartyPromise => row !== null);
}