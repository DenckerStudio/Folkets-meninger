import {
  SAKSSOK_SUB_SEARCH_IDS,
  type SakssokSubSearch,
  type SakssokSubSearchId,
} from '@/lib/admin/research/sakssok/schema';

const LABELS: Record<SakssokSubSearchId, string> = {
  gjeldende_rett: 'Gjeldende lov og forskrift',
  myndighet: 'Myndighetenes holdning',
  stortinget: 'Stortinget (saker, høringer, spørsmål)',
  eu_eos: 'EU/EØS',
  argumenter: 'Argumenter for og mot',
};

export function buildDefaultSubSearches(problemStatement: string): SakssokSubSearch[] {
  const base = problemStatement.trim();
  return SAKSSOK_SUB_SEARCH_IDS.map((id) => ({
    id,
    label: LABELS[id],
    query: defaultQueryForSubSearch(id, base),
    enabled: true,
    status: 'pending' as const,
  }));
}

function defaultQueryForSubSearch(id: SakssokSubSearchId, base: string): string {
  switch (id) {
    case 'gjeldende_rett':
      return `${base} lov forskrift`;
    case 'myndighet':
      return `${base} regjeringen departement`;
    case 'stortinget':
      return base;
    case 'eu_eos':
      return `${base} EU EØS direktiv forordning`;
    case 'argumenter':
      return `${base} argumenter kritikk støtte`;
    default: {
      const _never: never = id;
      return _never;
    }
  }
}

export function mergeSubSearchOverrides(
  defaults: SakssokSubSearch[],
  overrides: SakssokSubSearch[] | undefined,
): SakssokSubSearch[] {
  if (!overrides?.length) return defaults;
  const byId = new Map(defaults.map((row) => [row.id, row]));
  for (const row of overrides) {
    const current = byId.get(row.id);
    if (!current) continue;
    byId.set(row.id, {
      ...current,
      query: row.query?.trim() || current.query,
      enabled: typeof row.enabled === 'boolean' ? row.enabled : current.enabled,
    });
  }
  return SAKSSOK_SUB_SEARCH_IDS.map((id) => byId.get(id)!);
}