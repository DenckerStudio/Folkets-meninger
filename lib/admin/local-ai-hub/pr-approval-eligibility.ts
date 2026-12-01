import { type CiRollup, ciBlocksMerge } from '@/lib/admin/local-ai-hub/ci-rollup';
import type { GithubPull } from '@/lib/admin/local-ai-hub/github-client';
import type { ReviewVerdictOutcome } from '@/lib/admin/local-ai-hub/verdict-parser';

export type PrApprovalEligibility = {
  canApprove: boolean;
  reasons: string[];
};

export function computePrApprovalEligibility(input: {
  pull: GithubPull | null;
  ci: CiRollup | null;
  localReview: ReviewVerdictOutcome;
}): PrApprovalEligibility {
  const reasons: string[] = [];
  const pull = input.pull;

  if (!pull) {
    reasons.push('Fant ingen tilknyttet pull request');
    return { canApprove: false, reasons };
  }
  if (pull.state !== 'open') {
    reasons.push('Pull request er ikke åpen');
  }
  if (pull.draft === true) {
    reasons.push('Pull request er et utkast (draft)');
  }
  if (pull.mergeable === null) {
    reasons.push('GitHub beregner fortsatt om pull request kan merges');
  } else if (pull.mergeable === false) {
    reasons.push('Pull request er ikke mergebar (konflikt eller sperre)');
  }
  if (input.ci === null) {
    reasons.push('Kunne ikke hente CI-status');
  } else if (ciBlocksMerge(input.ci)) {
    reasons.push(input.ci.summary);
  }
  if (input.localReview !== 'pass') {
    reasons.push(
      input.localReview === 'fail'
        ? 'LOCAL-REVIEW har ikke godkjent denne head-SHA'
        : 'Mangler LOCAL-REVIEW PASS på nøyaktig samme head-SHA',
    );
  }

  const canApprove = reasons.length === 0;
  return { canApprove, reasons: canApprove ? [] : reasons };
}