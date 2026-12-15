import type { WakeupAgreementEvaluation } from '@/lib/research/wakeup-reports/agreement';

export type WakeupCriterionStatus = 'met' | 'not_met' | 'missing_data';

export type WakeupCriterionId =
  | 'agreement'
  | 'engagement'
  | 'no_local_coverage'
  | 'webhook_dispatched';

export type WakeupCriterionResult = {
  id: WakeupCriterionId;
  status: WakeupCriterionStatus;
  label: string;
  detail: string;
  value?: number | string | null;
};

export type WakeupReportEvaluation = {
  criteria: WakeupCriterionResult[];
  eligibleForWebhook: boolean;
  agreement: WakeupAgreementEvaluation;
  engagement: number | null;
  seriousnessScore: number;
};