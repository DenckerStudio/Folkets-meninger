import { aggregatePartyStancesFromVoteringRows } from '@/lib/stortinget-votering-rag';
import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';
import {
  parseStortingetRepresentantVoteCode,
  type RepresentantStortingetVote,
} from '@/lib/politiker-profile-stemmer-model';

export type VoteringsresultatRow = {
  votering?: number;
  representant?: { id?: string; parti?: { id?: string } };
};

export async function fetchVoteringsresultatRows(voteringId: string): Promise<VoteringsresultatRow[]> {
  const res = await fetch(
    stortingetUrl('/eksport/voteringsresultat', {
      voteringid: voteringId,
      format: 'json' satisfies StortingetFormat,
    }),
    { next: { revalidate: 3600 } },
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { voteringsresultat_liste?: VoteringsresultatRow[] };
  return data.voteringsresultat_liste ?? [];
}

export function partyStanceFromRows(
  rows: VoteringsresultatRow[],
  partyId: string,
): 'for' | 'mot' | null {
  const mapped = rows
    .filter((row) => String(row.representant?.parti?.id ?? '') === partyId)
    .map((row) => ({
      partiId: partyId,
      votering: Number(row.votering ?? 0),
    }));
  const stances = aggregatePartyStancesFromVoteringRows(mapped);
  return stances[partyId] ?? null;
}

export function representantVoteFromRows(
  rows: VoteringsresultatRow[],
  personId: string,
): RepresentantStortingetVote | null {
  const row = rows.find((item) => String(item.representant?.id ?? '') === personId);
  if (!row) return null;
  return parseStortingetRepresentantVoteCode(Number(row.votering ?? 0));
}

export function partyAttendanceStats(
  rows: VoteringsresultatRow[],
  partyId: string,
): { for: number; mot: number; ikke_tilstede: number; total: number } {
  const stats = { for: 0, mot: 0, ikke_tilstede: 0, total: 0 };
  for (const row of rows) {
    if (String(row.representant?.parti?.id ?? '') !== partyId) continue;
    stats.total += 1;
    const vote = parseStortingetRepresentantVoteCode(Number(row.votering ?? 0));
    if (vote === 'for') stats.for += 1;
    else if (vote === 'mot') stats.mot += 1;
    else stats.ikke_tilstede += 1;
  }
  return stats;
}