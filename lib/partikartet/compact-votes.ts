import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import {
  accumulatePartyPairFromStances,
  type PartyPairMatrix,
} from '@/lib/partikartet/party-pair-agreement';
import { partyStanceFromRows, type VoteringsresultatRow } from '@/lib/sammenlign/votering-results';

/** Fixed party column order for compact vote strings (matches `PARTY_LABELS`). */
export const PARTIKARTET_PARTY_ORDER = Object.keys(PARTY_LABELS);

/** Nine characters: `f` for, `m` mot, `.` no party line (abstain / absent / mixed without majority). */
export type CompactPartyVotes = string & { readonly __brand: 'CompactPartyVotes' };

export function partyStanceFromCompactVotes(
  votes: CompactPartyVotes,
  partyId: string,
): 'for' | 'mot' | null {
  const idx = PARTIKARTET_PARTY_ORDER.indexOf(partyId);
  if (idx < 0 || idx >= votes.length) return null;
  const c = votes[idx];
  if (c === 'f') return 'for';
  if (c === 'm') return 'mot';
  return null;
}

export function compactPartyVotesFromRows(rows: VoteringsresultatRow[]): CompactPartyVotes {
  let out = '';
  for (const partyId of PARTIKARTET_PARTY_ORDER) {
    const stance = partyStanceFromRows(rows, partyId);
    if (stance === 'for') out += 'f';
    else if (stance === 'mot') out += 'm';
    else out += '.';
  }
  return out as CompactPartyVotes;
}

export function comparableStancesFromCompactVotes(
  votes: CompactPartyVotes,
  partyIds: readonly string[] = PARTIKARTET_PARTY_ORDER,
): Record<string, 'for' | 'mot'> | null {
  const out: Record<string, 'for' | 'mot'> = {};
  for (const id of partyIds) {
    const stance = partyStanceFromCompactVotes(votes, id);
    if (stance !== 'for' && stance !== 'mot') return null;
    out[id] = stance;
  }
  return out;
}

export function accumulatePartyPairFromCompactVotes(
  matrix: PartyPairMatrix,
  votes: CompactPartyVotes,
  partyIds: readonly string[] = PARTIKARTET_PARTY_ORDER,
): boolean {
  const comparable = comparableStancesFromCompactVotes(votes, partyIds);
  if (!comparable) return false;
  accumulatePartyPairFromStances(matrix, comparable, partyIds);
  return true;
}