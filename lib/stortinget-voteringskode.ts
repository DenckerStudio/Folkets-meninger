/**
 * Per-representant voteringskode i Stortingets voteringsresultat-eksport.
 * @see https://data.stortinget.no/eksport/voteringsresultat
 */
export const STORTINGET_REP_VOTE_CODE = {
  ikke_tilstede: 1,
  for: 2,
  mot: 3,
} as const;

export function stortingetRepVoteIsFor(code: number): boolean {
  return code === STORTINGET_REP_VOTE_CODE.for;
}

export function stortingetRepVoteIsMot(code: number): boolean {
  return code === STORTINGET_REP_VOTE_CODE.mot;
}