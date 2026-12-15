/**
 * Kildevekt for partistandpunkt i valgomat (FD-77).
 * Speiler `valgomat_party_position_source_weight` i databasen.
 */
export const VALGOMAT_PARTY_POSITION_KILDE_TYPES = [
  'votering',
  'innstilling_merknad',
  'program',
  'horingssvar',
] as const;

export type ValgomatPartyPositionKildetype = (typeof VALGOMAT_PARTY_POSITION_KILDE_TYPES)[number];

/** Votering 1.0 > innstilling_merknad 0.75 > program og høringssvar 0.5 */
export const VALGOMAT_PARTY_POSITION_SOURCE_WEIGHTS: Record<
  ValgomatPartyPositionKildetype,
  number
> = {
  votering: 1.0,
  innstilling_merknad: 0.75,
  program: 0.5,
  horingssvar: 0.5,
};

export function valgomatPartyPositionSourceWeight(
  kildetype: ValgomatPartyPositionKildetype,
): number {
  return VALGOMAT_PARTY_POSITION_SOURCE_WEIGHTS[kildetype];
}