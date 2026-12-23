import type { PolitikerOversikt, SporsmalType } from '@/lib/stortinget';
import { getSporsmalListe } from '@/lib/stortinget';
import { getServiceSupabase } from '@/lib/supabase';
import {
  isStortingetSporsmalDbPopulated,
  loadSporsmalForSesjonFromDb,
} from '@/lib/stortinget-sporsmal/db-read';
import {
  formatSporsmalDate,
  getSporsmalEmner,
  getSporsmalFraNavn,
  getSporsmalQuestionBody,
  getSporsmalTitle,
  type StortingetSporsmal,
} from '@/lib/stortinget-sporsmal';
import { sporsmalTypeLabel } from '@/lib/stortinget-sporsmal';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import { getMinisterSporsmalMatchTitle } from '@/lib/politiker-sporsmal-count';

export type PolitikerSakRole = 'forslagstiller' | 'saksordfoerer';

export type PolitikerSakItem = {
  id: string;
  title: string;
  category: string | null;
  sakKind: string | null;
  status: string;
  role: PolitikerSakRole;
};

export type PolitikerTopicStat = {
  name: string;
  count: number;
};

export type PolitikerSporsmalItem = {
  id: string;
  title: string;
  type: SporsmalType;
  typeLabel: string;
  date: string | null;
  status: string | null;
  emner: string[];
  direction: 'fra' | 'til';
  counterparty: string | null;
  questionText: string;
  answerText: string | null;
  begrunnelse: string | null;
};

export type PolitikerProfileData = {
  broughtUpSaker: PolitikerSakItem[];
  saksordfoererSaker: PolitikerSakItem[];
  allSaker: PolitikerSakItem[];
  topicStats: PolitikerTopicStat[];
  sporsmalFra: PolitikerSporsmalItem[];
  sporsmalTil: PolitikerSporsmalItem[];
  /** Samme tall som på /dashboard/politikere (sesjon, fra + til minister). */
  sporsmalSesjonCount: number;
  isPlatformVerified: boolean;
};

type PolitikerSakRow = {
  id: string;
  title: string;
  category: string | null;
  sak_kind: string | null;
  status: string;
  role: PolitikerSakRole;
};

function buildTopicStats(saker: PolitikerSakItem[]): PolitikerTopicStat[] {
  const counts = new Map<string, number>();
  for (const sak of saker) {
    const key = sak.category?.trim() || 'Ukjent tema';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'no'));
}

function mapSporsmalItem(
  item: StortingetSporsmal,
  type: SporsmalType,
  direction: 'fra' | 'til',
  counterparty: string | null,
): PolitikerSporsmalItem | null {
  if (!item.id) return null;
  const answer =
    typeof item.answer_text === 'string' && item.answer_text.trim() ? item.answer_text.trim() : null;
  const begrunnelse =
    typeof item.begrunnelse === 'string' && item.begrunnelse.trim() ? item.begrunnelse.trim() : null;

  return {
    id: String(item.id),
    title: getSporsmalTitle(item),
    type,
    typeLabel: sporsmalTypeLabel(type),
    date: formatSporsmalDate(item.sendt_dato || item.datert_dato),
    status: item.status != null ? String(item.status) : null,
    emner: getSporsmalEmner(item),
    direction,
    counterparty,
    questionText: getSporsmalQuestionBody(item),
    answerText: answer,
    begrunnelse,
  };
}

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

async function getPolitikerSakerFromCache(personId: string): Promise<PolitikerSakItem[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service.rpc('get_politiker_saker_from_cache', {
    p_stortinget_rep_id: personId,
  });

  if (error) {
    console.error('get_politiker_saker_from_cache failed:', error);
    return [];
  }

  return ((data as PolitikerSakRow[] | null) ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    sakKind: row.sak_kind,
    status: row.status,
    role: row.role,
  }));
}

type SporsmalWithType = { type: SporsmalType; item: StortingetSporsmal };

async function loadAllSporsmalForSesjon(sesjonId: string): Promise<SporsmalWithType[]> {
  if (await isStortingetSporsmalDbPopulated()) {
    const fromDb = await loadSporsmalForSesjonFromDb(sesjonId);
    if (fromDb) {
      return fromDb.map((item) => ({
        item,
        type: (item.type as SporsmalType) || 'skriftligesporsmal',
      }));
    }
  }

  const types: SporsmalType[] = ['skriftligesporsmal', 'sporretimesporsmal', 'interpellasjoner'];
  const lists = await Promise.all(
    types.map(async (type) => ({
      type,
      items: await getSporsmalListe({ type, sesjonId, nextRevalidateSeconds: 3600 }),
    })),
  );

  const out: SporsmalWithType[] = [];
  for (const { type, items } of lists) {
    for (const raw of items) {
      out.push({ type, item: raw as StortingetSporsmal });
    }
  }
  return out;
}

async function getPolitikerSporsmal(
  personId: string,
  rep: PolitikerOversikt,
): Promise<{ fra: PolitikerSporsmalItem[]; til: PolitikerSporsmalItem[]; sesjonCount: number }> {
  const ministerTitle = getMinisterSporsmalMatchTitle(rep.tittel, rep.erRegjeringsmedlem);
  const allItems = await loadAllSporsmalForSesjon(STORTINGET_ACTIVE_SESSION_ID);

  const fra: PolitikerSporsmalItem[] = [];
  const til: PolitikerSporsmalItem[] = [];

  for (const { type, item } of allItems) {
    const fraId = item.sporsmal_fra?.id;
    if (fraId && String(fraId) === personId) {
      const mapped = mapSporsmalItem(item, type, 'fra', item.sporsmal_til_minister_tittel ?? null);
      if (mapped) fra.push(mapped);
    }

    if (ministerTitle && item.sporsmal_til_minister_tittel?.toLowerCase() === ministerTitle) {
      const mapped = mapSporsmalItem(
        item,
        type,
        'til',
        getSporsmalFraNavn(item) ?? item.sporsmal_fra?.parti?.navn ?? null,
      );
      if (mapped) til.push(mapped);
    }
  }

  const sortByDate = (a: PolitikerSporsmalItem, b: PolitikerSporsmalItem) =>
    (b.date ?? '').localeCompare(a.date ?? '', 'no');

  const sesjonCount = fra.length + til.length;

  return {
    fra: fra.sort(sortByDate).slice(0, 40),
    til: til.sort(sortByDate).slice(0, 40),
    sesjonCount,
  };
}

async function isPolitikerPlatformVerified(stortingetRepId: string): Promise<boolean> {
  if (!hasServiceSupabase()) return false;

  const service = getServiceSupabase();
  const { data } = await service
    .from('politician_profiles')
    .select('id')
    .eq('stortinget_rep_id', stortingetRepId)
    .maybeSingle();
  return Boolean(data);
}

export async function getPolitikerProfileData(
  personId: string,
  rep: PolitikerOversikt,
): Promise<PolitikerProfileData> {
  const [saker, sporsmal, isPlatformVerified] = await Promise.all([
    getPolitikerSakerFromCache(personId),
    getPolitikerSporsmal(personId, rep),
    isPolitikerPlatformVerified(personId),
  ]);

  const broughtUpSaker = saker.filter((s) => s.role === 'forslagstiller');
  const saksordfoererSaker = saker.filter((s) => s.role === 'saksordfoerer');
  const topicStats = buildTopicStats(saker);

  return {
    broughtUpSaker,
    saksordfoererSaker,
    allSaker: saker,
    topicStats,
    sporsmalFra: sporsmal.fra,
    sporsmalTil: sporsmal.til,
    sporsmalSesjonCount: sporsmal.sesjonCount,
    isPlatformVerified,
  };
}
