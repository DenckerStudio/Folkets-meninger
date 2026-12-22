import 'server-only';

import { getPolitikerStemmerBundle } from '@/lib/politiker-profile-stemmer';
import type { PolitikerSakItem, PolitikerSakRole } from '@/lib/politiker-profile-data';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import { getServiceSupabase } from '@/lib/supabase';
import type { PolitikerOversikt } from '@/lib/stortinget';
import {
  PARTY_PROMISE_DEFAULT_PERIOD,
  POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT,
} from '@/lib/party-promises/constants';
import {
  normalizePoliticianHistoryTopicFilter,
  parsePoliticianHistoryLimit,
} from '@/lib/ops/politician-history-params';

export {
  POLITICIAN_HISTORY_DEFAULT_LIMIT,
  POLITICIAN_HISTORY_MAX_LIMIT,
  normalizePoliticianHistoryTopicFilter,
  parsePoliticianHistoryLimit,
} from '@/lib/ops/politician-history-params';

export type PoliticianHistoryMediaItem = {
  topic: string;
  episode_title: string;
  air_date: string;
  summary_stance: string;
  source: string;
  source_url: string;
};

export type PoliticianHistorySporsmalItem = {
  id: string;
  title: string;
  sporsmal_type: string;
  status: string | null;
  datert_dato: string | null;
  emner: string[];
  excerpt: string;
};

export type PoliticianHistoryVoteItem = {
  sak_id: string;
  title: string;
  dato: string | null;
  stemme: 'for' | 'mot' | 'ikke_tilstede';
};

export type PoliticianHistoryPartyPromiseItem = {
  id: string;
  party_code: string;
  party_name: string;
  period: string;
  program_title: string;
  chapter: string | null;
  topic_tags: string[];
  promise_text: string;
  summary: string | null;
  source_url: string;
  page_number: number | null;
};

export type PoliticianHistoryPayload = {
  politician_id: string;
  media_appearances: PoliticianHistoryMediaItem[];
  sporsmal: PoliticianHistorySporsmalItem[];
  votes: PoliticianHistoryVoteItem[];
  party_promises: PoliticianHistoryPartyPromiseItem[];
};

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

function matchesTopicFilter(haystack: string, filter: string): boolean {
  return haystack.toLowerCase().includes(filter.toLowerCase());
}

async function loadPoliticianRep(politicianId: string): Promise<PolitikerOversikt | null> {
  const id = politicianId.trim();
  if (!id) return null;
  const roster = await getPolitikereOversikt();
  return roster.find((rep) => String(rep.id) === id) ?? null;
}

async function loadPoliticianSaker(personId: string): Promise<PolitikerSakItem[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service.rpc('get_politiker_saker_from_cache', {
    p_stortinget_rep_id: personId,
  });

  if (error || !Array.isArray(data)) return [];

  type PolitikerSakRow = {
    id: string;
    title: string;
    category: string | null;
    sak_kind: string | null;
    status: string;
    role: PolitikerSakRole;
  };

  return ((data as PolitikerSakRow[] | null) ?? [])
    .map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      sakKind: row.sak_kind,
      status: row.status,
      role: row.role,
    }))
    .filter((item) => item.id && item.title);
}

async function loadMediaAppearances(
  politicianId: string,
  limit: number,
  topicFilter: string | null,
): Promise<PoliticianHistoryMediaItem[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('politician_media_appearances')
    .select('topic, episode_title, air_date, summary_stance, source, source_url')
    .eq('politician_id', politicianId)
    .order('air_date', { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  const mapped: PoliticianHistoryMediaItem[] = [];
  for (const row of data) {
    const topic = typeof row.topic === 'string' ? row.topic.trim() : '';
    const episode_title = typeof row.episode_title === 'string' ? row.episode_title.trim() : '';
    const air_date = typeof row.air_date === 'string' ? row.air_date : '';
    const summary_stance =
      typeof row.summary_stance === 'string' ? row.summary_stance.trim() : '';
    const source_url = typeof row.source_url === 'string' ? row.source_url.trim() : '';
    const source =
      typeof row.source === 'string' && row.source.trim() ? row.source.trim() : 'NRK Debatten';
    if (!topic || !episode_title || !summary_stance || !source_url) continue;
    mapped.push({
      topic,
      episode_title,
      air_date,
      summary_stance,
      source,
      source_url,
    });
  }

  if (!topicFilter) return mapped;
  return mapped.filter((row) =>
    matchesTopicFilter(`${row.topic} ${row.episode_title} ${row.summary_stance}`, topicFilter),
  );
}

async function loadSporsmalHistory(
  politicianId: string,
  limit: number,
  topicFilter: string | null,
): Promise<PoliticianHistorySporsmalItem[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_sporsmal')
    .select(
      'id, title, sporsmal_type, status, datert_dato, emner, question_text, begrunnelse, answer_text',
    )
    .or(`sporsmal_fra_id.eq.${politicianId},besvart_av_id.eq.${politicianId},sporsmal_til_id.eq.${politicianId}`)
    .order('datert_dato', { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error || !data) return [];

  const items: PoliticianHistorySporsmalItem[] = [];
  for (const row of data) {
    const emnerRaw = row.emner;
    const emner =
      Array.isArray(emnerRaw) && emnerRaw.every((e) => typeof e === 'string')
        ? (emnerRaw as string[])
        : [];
    const excerptSource =
      typeof row.question_text === 'string'
        ? row.question_text
        : typeof row.begrunnelse === 'string'
          ? row.begrunnelse
          : typeof row.answer_text === 'string'
            ? row.answer_text
            : '';
    const excerpt = excerptSource.trim().slice(0, 320);
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    if (!title) continue;

    const item: PoliticianHistorySporsmalItem = {
      id: String(row.id),
      title,
      sporsmal_type: String(row.sporsmal_type ?? ''),
      status: row.status != null ? String(row.status) : null,
      datert_dato: typeof row.datert_dato === 'string' ? row.datert_dato : null,
      emner,
      excerpt,
    };

    if (
      topicFilter &&
      !matchesTopicFilter(`${item.title} ${item.excerpt} ${emner.join(' ')}`, topicFilter)
    ) {
      continue;
    }

    items.push(item);
  }

  return items.slice(0, limit);
}

function politicianPartyCode(rep: PolitikerOversikt): string | null {
  const code = rep.parti?.id?.trim();
  return code || null;
}

async function loadPartyPromisesForPolitician(
  rep: PolitikerOversikt,
  topicFilter: string | null,
): Promise<PoliticianHistoryPartyPromiseItem[]> {
  const partyCode = politicianPartyCode(rep);
  if (!partyCode || !hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('party_promises')
    .select(
      'id, party_code, party_name, period, program_title, chapter, topic_tags, promise_text, summary, source_url, page_number',
    )
    .eq('party_code', partyCode)
    .eq('period', PARTY_PROMISE_DEFAULT_PERIOD)
    .order('created_at', { ascending: false })
    .limit(POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT);

  if (error || !data) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code !== '42P01') {
      console.warn('[politician-history] party_promises read failed', error?.message);
    }
    return [];
  }

  const items: PoliticianHistoryPartyPromiseItem[] = [];
  for (const row of data) {
    const topic_tags =
      Array.isArray(row.topic_tags) && row.topic_tags.every((t) => typeof t === 'string')
        ? (row.topic_tags as string[])
        : [];
    const promise_text = typeof row.promise_text === 'string' ? row.promise_text.trim() : '';
    const program_title = typeof row.program_title === 'string' ? row.program_title.trim() : '';
    const source_url = typeof row.source_url === 'string' ? row.source_url.trim() : '';
    if (!promise_text || !program_title || !source_url) continue;

    const item: PoliticianHistoryPartyPromiseItem = {
      id: String(row.id),
      party_code: typeof row.party_code === 'string' ? row.party_code.trim() : partyCode,
      party_name:
        typeof row.party_name === 'string' && row.party_name.trim()
          ? row.party_name.trim()
          : rep.parti.navn,
      period:
        typeof row.period === 'string' && row.period.trim()
          ? row.period.trim()
          : PARTY_PROMISE_DEFAULT_PERIOD,
      program_title,
      chapter: typeof row.chapter === 'string' && row.chapter.trim() ? row.chapter.trim() : null,
      topic_tags,
      promise_text,
      summary: typeof row.summary === 'string' && row.summary.trim() ? row.summary.trim() : null,
      source_url,
      page_number:
        typeof row.page_number === 'number' && Number.isFinite(row.page_number)
          ? row.page_number
          : null,
    };

    if (
      topicFilter &&
      !matchesTopicFilter(
        `${item.promise_text} ${item.summary ?? ''} ${item.chapter ?? ''} ${topic_tags.join(' ')} ${item.program_title}`,
        topicFilter,
      )
    ) {
      continue;
    }

    items.push(item);
  }

  return items.slice(0, POLITICIAN_HISTORY_PARTY_PROMISES_LIMIT);
}

async function loadVoteHistory(
  rep: PolitikerOversikt,
  saker: PolitikerSakItem[],
  limit: number,
  topicFilter: string | null,
): Promise<PoliticianHistoryVoteItem[]> {
  const bundle = await getPolitikerStemmerBundle(rep, saker, { maxIssues: 40, maxRows: limit });
  if (bundle.status !== 'ok') return [];

  return bundle.rows
    .filter((row) => {
      if (!topicFilter) return true;
      return matchesTopicFilter(`${row.sakTitle} ${row.voteringTema}`, topicFilter);
    })
    .slice(0, limit)
    .map((row) => ({
      sak_id: row.issueId,
      title: row.sakTitle,
      dato: row.votedAtIso,
      stemme: row.representantVote,
    }));
}

export async function buildPoliticianHistory(args: {
  politicianId: string;
  limit: number;
  topicFilter: string | null;
}): Promise<PoliticianHistoryPayload | null> {
  const politicianId = args.politicianId.trim();
  if (!politicianId) return null;

  const rep = await loadPoliticianRep(politicianId);
  if (!rep) return null;

  const saker = await loadPoliticianSaker(politicianId);
  const [media_appearances, sporsmal, votes, party_promises] = await Promise.all([
    loadMediaAppearances(politicianId, args.limit, args.topicFilter),
    loadSporsmalHistory(politicianId, args.limit, args.topicFilter),
    loadVoteHistory(rep, saker, args.limit, args.topicFilter),
    loadPartyPromisesForPolitician(rep, args.topicFilter),
  ]);

  return {
    politician_id: politicianId,
    media_appearances,
    sporsmal,
    votes,
    party_promises,
  };
}