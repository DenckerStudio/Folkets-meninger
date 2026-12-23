import type { RepresentantStortingetVote } from '@/lib/politiker-profile-stemmer-model';

export type ComparableVote = 'for' | 'mot';

export const SAMMENLIGN_MIN_COMPARABLE_PERCENT = 3;

export function isComparableVote(vote: RepresentantStortingetVote | null | undefined): vote is ComparableVote {
  return vote === 'for' || vote === 'mot';
}

/** True when every vote is for or mot (not missing / ikke til stede). */
export function votesAreComparable(votes: Array<ComparableVote | RepresentantStortingetVote | null>): boolean {
  return votes.length > 0 && votes.every((v) => isComparableVote(v));
}

/** True when all comparable votes are the same. */
export function allComparableVotesAgree(votes: ComparableVote[]): boolean {
  if (votes.length === 0) return false;
  const first = votes[0];
  return votes.every((v) => v === first);
}

export type GroupAgreement = {
  comparable: number;
  agree: number;
  agreementPercent: number | null;
};

export function computeGroupAgreement(comparable: number, agree: number): GroupAgreement {
  if (comparable <= 0) {
    return { comparable: 0, agree: 0, agreementPercent: null };
  }
  const agreementPercent =
    comparable >= SAMMENLIGN_MIN_COMPARABLE_PERCENT
      ? Math.round((agree / comparable) * 100)
      : null;
  return { comparable, agree, agreementPercent };
}