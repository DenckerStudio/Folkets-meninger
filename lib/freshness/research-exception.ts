import type { PollThresholdEvaluation } from '@/lib/polls/threshold/types';
import type { WakeupReportEvaluation } from '@/lib/research/wakeup-reports/types';

/** Gjenbruker eksisterende terskelvurdering (uten ukentlig grense / ferskhet). */
export function pollThresholdPassesResearchException(
  evaluation: PollThresholdEvaluation,
): boolean {
  const disagreementOk =
    evaluation.disagreement.kind === 'evaluated' && evaluation.disagreement.status === 'pass';
  const coreMet = evaluation.criteria
    .filter((c) => c.id !== 'disagreement' && c.id !== 'weekly_cap')
    .every((c) => c.status === 'met');
  return coreMet && disagreementOk;
}

export function wakeupPassesResearchException(evaluation: WakeupReportEvaluation): boolean {
  const coverageMet =
    evaluation.criteria.find((c) => c.id === 'no_local_coverage')?.status === 'met';
  const engagementMet = evaluation.criteria.find((c) => c.id === 'engagement')?.status === 'met';
  return (
    evaluation.agreement.status === 'pass' && coverageMet === true && engagementMet === true
  );
}