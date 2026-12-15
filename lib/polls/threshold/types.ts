export type CriterionStatus = 'met' | 'not_met' | 'missing_data';

export type PollThresholdCriterionId =
  | 'breadth'
  | 'seriousness'
  | 'growth'
  | 'disagreement'
  | 'no_blocking_poll'
  | 'weekly_cap';

export type PollThresholdCriterionResult = {
  id: PollThresholdCriterionId;
  status: CriterionStatus;
  label: string;
  detail: string;
  value?: number | string | null;
};

export type PollThresholdTopicSignals = {
  distinctSourceKeys: string[];
  averageRelevance: number | null;
  signalCount: number;
  seriousnessScore: number;
  recentActivity: number;
  baselineActivity: number | null;
  hasBlockingPoll: boolean;
  recentlyClosedPoll: boolean;
  stortingetIssueInTreatment: boolean;
  openHearingOnIssue: boolean;
};

export type PollThresholdDisagreementInput =
  | { kind: 'missing' }
  | {
      kind: 'evaluated';
      maxSharePct: number | null;
      status: 'pass' | 'fail' | 'missing_data';
    };

export type PollThresholdEvaluation = {
  criteria: PollThresholdCriterionResult[];
  eligibleForAlert: boolean;
  showAsCandidate: boolean;
  weightedScore: number;
  disagreement: PollThresholdDisagreementInput;
};