import { computeGroupAgreement } from '@/lib/sammenlign/agreement';
import { partyStanceFromRows, type VoteringsresultatRow } from '@/lib/sammenlign/votering-results';

export type PartyPairKey = `${string}:${string}`;

export type PartyPairStats = {
  comparable: number;
  agree: number;
};

export type PartyPairMatrix = Map<PartyPairKey, PartyPairStats>;

export type PartyPairCell = PartyPairStats & {
  agreementPercent: number | null;
};

export function canonicalPairKey(a: string, b: string): PartyPairKey {
  return (a < b ? `${a}:${b}` : `${b}:${a}`) as PartyPairKey;
}

export function createEmptyPartyPairMatrix(): PartyPairMatrix {
  return new Map();
}

export function partyPairAgreementPercent(stats: PartyPairStats): number | null {
  return computeGroupAgreement(stats.comparable, stats.agree).agreementPercent;
}

export function toPartyPairCell(stats: PartyPairStats): PartyPairCell {
  return {
    ...stats,
    agreementPercent: partyPairAgreementPercent(stats),
  };
}

export function accumulatePartyPairFromStances(
  matrix: PartyPairMatrix,
  stances: Record<string, 'for' | 'mot'>,
  partyIds: readonly string[],
): void {
  for (let i = 0; i < partyIds.length; i += 1) {
    for (let j = i + 1; j < partyIds.length; j += 1) {
      const left = partyIds[i];
      const right = partyIds[j];
      const leftStance = stances[left];
      const rightStance = stances[right];
      if (!leftStance || !rightStance) continue;

      const key = canonicalPairKey(left, right);
      const cell = matrix.get(key) ?? { comparable: 0, agree: 0 };
      cell.comparable += 1;
      if (leftStance === rightStance) cell.agree += 1;
      matrix.set(key, cell);
    }
  }
}

export function stancesForPartiesFromRows(
  rows: VoteringsresultatRow[],
  partyIds: readonly string[],
): Record<string, 'for' | 'mot' | null> {
  const out: Record<string, 'for' | 'mot' | null> = {};
  for (const id of partyIds) {
    out[id] = partyStanceFromRows(rows, id);
  }
  return out;
}

export function comparableStancesFromRows(
  rows: VoteringsresultatRow[],
  partyIds: readonly string[],
): Record<string, 'for' | 'mot'> | null {
  const raw = stancesForPartiesFromRows(rows, partyIds);
  const out: Record<string, 'for' | 'mot'> = {};
  for (const id of partyIds) {
    const stance = raw[id];
    if (stance !== 'for' && stance !== 'mot') return null;
    out[id] = stance;
  }
  return out;
}

export function accumulatePartyPairFromRows(
  matrix: PartyPairMatrix,
  rows: VoteringsresultatRow[],
  partyIds: readonly string[],
): boolean {
  const stances = stancesForPartiesFromRows(rows, partyIds);
  const comparable: Record<string, 'for' | 'mot'> = {};
  for (const id of partyIds) {
    const stance = stances[id];
    if (stance !== 'for' && stance !== 'mot') return false;
    comparable[id] = stance;
  }
  accumulatePartyPairFromStances(matrix, comparable, partyIds);
  return true;
}

export function getPartyPairStats(matrix: PartyPairMatrix, a: string, b: string): PartyPairStats {
  if (a === b) return { comparable: 0, agree: 0 };
  const key = canonicalPairKey(a, b);
  return matrix.get(key) ?? { comparable: 0, agree: 0 };
}

export function serializePartyPairMatrix(matrix: PartyPairMatrix): Record<PartyPairKey, PartyPairCell> {
  const out: Record<PartyPairKey, PartyPairCell> = {};
  for (const [key, stats] of matrix.entries()) {
    out[key] = toPartyPairCell(stats);
  }
  return out;
}

/** For tests — matrix must be symmetric for unordered pairs. */
export function assertMatrixSymmetric(matrix: PartyPairMatrix, partyIds: readonly string[]): void {
  for (let i = 0; i < partyIds.length; i += 1) {
    for (let j = i + 1; j < partyIds.length; j += 1) {
      const a = partyIds[i];
      const b = partyIds[j];
      const ab = getPartyPairStats(matrix, a, b);
      const ba = getPartyPairStats(matrix, b, a);
      if (ab.comparable !== ba.comparable || ab.agree !== ba.agree) {
        throw new Error(`asymmetric matrix for ${a} and ${b}`);
      }
    }
  }
}

export type PartyRankEntry = {
  partyId: string;
  comparable: number;
  agree: number;
  agreementPercent: number | null;
};

export function rankPartyNeighbours(
  matrix: PartyPairMatrix,
  partyId: string,
  partyIds: readonly string[],
): { allies: PartyRankEntry[]; opposites: PartyRankEntry[] } {
  const entries: PartyRankEntry[] = [];
  for (const other of partyIds) {
    if (other === partyId) continue;
    const stats = getPartyPairStats(matrix, partyId, other);
    if (stats.comparable === 0) continue;
    entries.push({
      partyId: other,
      comparable: stats.comparable,
      agree: stats.agree,
      agreementPercent: partyPairAgreementPercent(stats),
    });
  }

  const ranked = entries.filter((entry) => entry.agreementPercent != null);
  const allies = [...ranked]
    .sort((a, b) => (b.agreementPercent ?? 0) - (a.agreementPercent ?? 0))
    .slice(0, 3);
  const opposites = [...ranked]
    .sort((a, b) => (a.agreementPercent ?? 0) - (b.agreementPercent ?? 0))
    .slice(0, 3);

  return { allies, opposites };
}

export type PartyBloc = 'venstre' | 'senter' | 'hoyre';

export const PARTY_BLOC: Record<string, PartyBloc> = {
  A: 'venstre',
  SV: 'venstre',
  R: 'venstre',
  MDG: 'venstre',
  Sp: 'senter',
  KrF: 'senter',
  V: 'senter',
  H: 'hoyre',
  FrP: 'hoyre',
};

export type CrossBlocSurprise = {
  partyA: string;
  partyB: string;
  agreementPercent: number;
  comparable: number;
};

export function findCrossBlocSurprises(
  matrix: PartyPairMatrix,
  partyIds: readonly string[],
  minAgreementPercent = 72,
): CrossBlocSurprise[] {
  const out: CrossBlocSurprise[] = [];
  for (let i = 0; i < partyIds.length; i += 1) {
    for (let j = i + 1; j < partyIds.length; j += 1) {
      const a = partyIds[i];
      const b = partyIds[j];
      const blocA = PARTY_BLOC[a];
      const blocB = PARTY_BLOC[b];
      if (!blocA || !blocB || blocA === blocB) continue;

      const stats = getPartyPairStats(matrix, a, b);
      const percent = partyPairAgreementPercent(stats);
      if (percent == null || percent < minAgreementPercent) continue;

      out.push({
        partyA: a,
        partyB: b,
        agreementPercent: percent,
        comparable: stats.comparable,
      });
    }
  }

  return out.sort((x, y) => y.agreementPercent - x.agreementPercent).slice(0, 6);
}