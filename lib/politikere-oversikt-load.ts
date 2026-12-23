import 'server-only';

import { cache } from 'react';
import {
  aktivPolitikerIds,
  enrichPolitikereWithActivity,
  filterPolitikereForOversikt,
  mergeActivePolitikere,
  type PolitikerOversiktEnriched,
} from '@/lib/politikere-oversikt-model';
import { fetchPolitikerActivityCounts } from '@/lib/politikere-oversikt-db';
import {
  getRegjeringsmedlemmer,
  getRepresentanter,
  getRepresentanterForPeriode,
  type PolitikerOversikt,
  type StortingetRegjeringsmedlem,
  type StortingetRepresentant,
} from '@/lib/stortinget';

export type PolitikerOversiktLoaded = PolitikerOversiktEnriched<PolitikerOversikt>;

function mapRepresentantToOversikt(rep: StortingetRepresentant): PolitikerOversikt {
  return { ...rep, erRegjeringsmedlem: false };
}

function mapRegjeringsmedlemToOversikt(member: StortingetRegjeringsmedlem): PolitikerOversikt {
  return {
    id: member.id,
    fornavn: member.fornavn,
    etternavn: member.etternavn,
    fylke: { navn: 'Regjeringen' },
    parti: member.parti,
    tittel: member.tittel,
    departement: member.departement,
    erRegjeringsmedlem: true,
    regjeringsSortering: member.sortering,
  };
}

async function getPolitikereOversiktImpl(periodeId?: string): Promise<PolitikerOversiktLoaded[]> {
  const [dagensResult, regjeringResult, periodeResult] = await Promise.allSettled([
    getRepresentanter(),
    getRegjeringsmedlemmer(),
    getRepresentanterForPeriode(periodeId),
  ]);

  const dagensrepresentanter =
    dagensResult.status === 'fulfilled'
      ? dagensResult.value.map(mapRepresentantToOversikt)
      : [];
  const regjering =
    regjeringResult.status === 'fulfilled'
      ? regjeringResult.value.map(mapRegjeringsmedlemToOversikt)
      : [];
  const periodeFallback =
    periodeResult.status === 'fulfilled'
      ? periodeResult.value.map(mapRepresentantToOversikt)
      : [];

  const merged = mergeActivePolitikere({
    dagensrepresentanter,
    regjering,
    periodeFallback,
  });

  const aktivIds = aktivPolitikerIds(
    dagensrepresentanter.length > 0 ? dagensrepresentanter : periodeFallback,
    regjering,
  );

  let activityMap: Awaited<ReturnType<typeof fetchPolitikerActivityCounts>> = new Map();
  try {
    activityMap = await fetchPolitikerActivityCounts(merged);
  } catch {
    activityMap = new Map();
  }

  const enriched = enrichPolitikereWithActivity(merged, aktivIds, activityMap);
  return filterPolitikereForOversikt(enriched);
}

/** Active MPs + regjering, deduped, with DB activity counts — cached per request. */
export const getPolitikereOversikt = cache(getPolitikereOversiktImpl);