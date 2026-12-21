import 'server-only';

import { getPolitikerStemmerBundle } from '@/lib/politiker-profile-stemmer';
import type { PolitikerSakItem, PolitikerSakRole } from '@/lib/politiker-profile-data';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import { getServiceSupabase } from '@/lib/supabase';
import type { PolitikerOversikt } from '@/lib/stortinget';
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

export type PoliticianHistoryPayload = {
  politician_id: string;
  media_appearances: PoliticianHistoryMediaItem[];
  sporsmal: PoliticianHistorySporsmalItem[];
  votes: PoliticianHistoryVoteItem[];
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
  const [media_appearances, sporsmal, votes] = await Promise.all([
    loadMediaAppearances(politicianId, args.limit, args.topicFilter),
    loadSporsmalHistory(politicianId, args.limit, args.topicFilter),
    loadVoteHistory(rep, saker, args.limit, args.topicFilter),
  ]);

  return {
    politician_id: politicianId,
    media_appearances,
    sporsmal,
    votes,
  };
}