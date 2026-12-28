export const REVIEW_INTEREST_FIELD_KEYS = [
  'interestScore',
  'interestRationale',
  'interestScoredAt',
  'interestAiUsed',
] as const;

export type ReviewInterestPatch = {
  interestScore: number;
  interestRationale: string;
  interestScoredAt: string;
  interestAiUsed: boolean;
};

export const REVIEW_INTEREST_ONLY_CONTEXT = 'reviewInterestOnly' as const;