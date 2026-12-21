export type PolitikerActivityCounts = {
  votes_count: number;
  sporsmal_count: number;
  saker_count: number;
};

export type PolitikerRosterEntry = {
  id: string;
  erRegjeringsmedlem: boolean;
  tittel?: string;
  departement?: string;
  regjeringsSortering?: number;
};

export type PolitikerOversiktEnriched<T extends PolitikerRosterEntry = PolitikerRosterEntry> = T &
  PolitikerActivityCounts & {
    erAktiv: boolean;
  };

export type MergePolitikereInput<T extends PolitikerRosterEntry> = {
  dagensrepresentanter: T[];
  regjering: T[];
  periodeFallback?: T[];
};

/** Merge active MPs and government; dedupe on Stortinget person id. */
export function mergeActivePolitikere<T extends PolitikerRosterEntry>(input: MergePolitikereInput<T>): T[] {
  const { dagensrepresentanter, regjering, periodeFallback } = input;
  const base =
    dagensrepresentanter.length > 0
      ? dagensrepresentanter
      : (periodeFallback ?? []);

  const map = new Map<string, T>();

  for (const rep of base) {
    map.set(rep.id, { ...rep, erRegjeringsmedlem: rep.erRegjeringsmedlem ?? false });
  }

  for (const member of regjering) {
    const existing = map.get(member.id);
    if (existing) {
      map.set(member.id, {
        ...existing,
        tittel: member.tittel ?? existing.tittel,
        departement: member.departement ?? existing.departement,
        erRegjeringsmedlem: true,
        regjeringsSortering: member.regjeringsSortering,
      });
    } else {
      map.set(member.id, member);
    }
  }

  return Array.from(map.values());
}

export function aktivPolitikerIds(
  dagensrepresentanter: Array<{ id: string }>,
  regjering: Array<{ id: string }>,
): Set<string> {
  const ids = new Set<string>();
  for (const rep of dagensrepresentanter) ids.add(String(rep.id));
  for (const member of regjering) ids.add(String(member.id));
  return ids;
}

const ZERO_COUNTS: PolitikerActivityCounts = {
  votes_count: 0,
  sporsmal_count: 0,
  saker_count: 0,
};

export function enrichPolitikereWithActivity<T extends PolitikerRosterEntry>(
  politikere: T[],
  aktivIds: Set<string>,
  countsById: Map<string, PolitikerActivityCounts>,
): PolitikerOversiktEnriched<T>[] {
  return politikere.map((rep) => {
    const counts = countsById.get(String(rep.id)) ?? ZERO_COUNTS;
    return {
      ...rep,
      ...counts,
      erAktiv: aktivIds.has(String(rep.id)),
    };
  });
}

export function hasRegisteredDbActivity(counts: PolitikerActivityCounts): boolean {
  return counts.votes_count > 0 || counts.sporsmal_count > 0 || counts.saker_count > 0;
}

/** Hide empty profiles: require active role or registered DB activity. */
export function filterPolitikereForOversikt<T extends PolitikerRosterEntry>(
  politikere: PolitikerOversiktEnriched<T>[],
): PolitikerOversiktEnriched<T>[] {
  return politikere.filter((rep) => rep.erAktiv || hasRegisteredDbActivity(rep));
}