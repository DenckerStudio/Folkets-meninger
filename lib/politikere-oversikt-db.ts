import 'server-only';

import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import type { PolitikerActivityCounts } from '@/lib/politikere-oversikt-model';
import {
  aggregateSporsmalSesjonCounts,
  type PolitikerSporsmalCountRow,
} from '@/lib/politiker-sporsmal-count';
import { getServiceSupabase } from '@/lib/supabase';

export type PolitikerActivityRosterEntry = {
  id: string | number;
  tittel?: string;
  erRegjeringsmedlem: boolean;
};

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

type IssueRoleRow = {
  detail_json: {
    ferdigbehandlet?: boolean;
    sak_opphav?: { forslagstiller_liste?: Array<{ id?: string }> };
    saksordfoerer_liste?: Array<{ id?: string }>;
  } | null;
};

function bumpCount(map: Map<string, PolitikerActivityCounts>, id: string, field: keyof PolitikerActivityCounts) {
  const key = String(id);
  const current = map.get(key) ?? { votes_count: 0, sporsmal_count: 0, saker_count: 0 };
  current[field] += 1;
  map.set(key, current);
}

function aggregateSakerCounts(rows: IssueRoleRow[]): Map<string, PolitikerActivityCounts> {
  const map = new Map<string, PolitikerActivityCounts>();

  for (const row of rows) {
    const detail = row.detail_json;
    if (!detail) continue;
    const ferdig = detail.ferdigbehandlet === true;
    const forslag = detail.sak_opphav?.forslagstiller_liste ?? [];
    const ordfoerere = detail.saksordfoerer_liste ?? [];
    const repIds = new Set<string>();

    for (const f of forslag) {
      if (f?.id) repIds.add(String(f.id));
    }
    for (const s of ordfoerere) {
      if (s?.id) repIds.add(String(s.id));
    }

    for (const repId of repIds) {
      bumpCount(map, repId, 'saker_count');
      if (ferdig) bumpCount(map, repId, 'votes_count');
    }
  }

  return map;
}

function mergeActivityMaps(
  base: Map<string, PolitikerActivityCounts>,
  extra: Map<string, PolitikerActivityCounts>,
): Map<string, PolitikerActivityCounts> {
  const out = new Map(base);
  for (const [id, counts] of extra) {
    const current = out.get(id) ?? { votes_count: 0, sporsmal_count: 0, saker_count: 0 };
    out.set(id, {
      votes_count: current.votes_count + counts.votes_count,
      sporsmal_count: current.sporsmal_count + counts.sporsmal_count,
      saker_count: current.saker_count + counts.saker_count,
    });
  }
  return out;
}

async function loadSporsmalCountRows(): Promise<PolitikerSporsmalCountRow[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_sporsmal')
    .select('id, sporsmal_fra_id, sporsmal_til_navn')
    .eq('sesjon_id', STORTINGET_ACTIVE_SESSION_ID);

  if (error) {
    console.warn('politikere oversikt: sporsmal aggregation failed', error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    sporsmal_fra_id: row.sporsmal_fra_id ?? null,
    sporsmal_til_navn: row.sporsmal_til_navn ?? null,
  }));
}

function sporsmalCountsToActivityMap(counts: Map<string, number>): Map<string, PolitikerActivityCounts> {
  const map = new Map<string, PolitikerActivityCounts>();
  for (const [id, sporsmal_count] of counts) {
    map.set(id, { votes_count: 0, sporsmal_count, saker_count: 0 });
  }
  return map;
}

async function aggregateSakerFromIssues(): Promise<Map<string, PolitikerActivityCounts>> {
  const map = new Map<string, PolitikerActivityCounts>();
  if (!hasServiceSupabase()) return map;

  const service = getServiceSupabase();
  const pageSize = 1000;
  let from = 0;
  const allRows: IssueRoleRow[] = [];

  for (;;) {
    const { data, error } = await service
      .from('stortinget_issues')
      .select('detail_json')
      .not('detail_json', 'is', null)
      .range(from, from + pageSize - 1);

    if (error) {
      console.warn('politikere oversikt: saker aggregation failed', error.message);
      break;
    }

    const batch = (data ?? []) as IssueRoleRow[];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return aggregateSakerCounts(allRows);
}

export async function fetchPolitikerActivityCounts(
  roster: PolitikerActivityRosterEntry[],
): Promise<Map<string, PolitikerActivityCounts>> {
  try {
    const [sporsmalRows, saker] = await Promise.all([loadSporsmalCountRows(), aggregateSakerFromIssues()]);
    const sporsmal = sporsmalCountsToActivityMap(aggregateSporsmalSesjonCounts(sporsmalRows, roster));
    return mergeActivityMaps(saker, sporsmal);
  } catch (error) {
    console.warn('politikere oversikt: activity counts failed', error);
    return new Map();
  }
}