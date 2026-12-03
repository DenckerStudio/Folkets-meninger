import type { CiRollup } from '@/lib/admin/local-ai-hub/ci-rollup';
import type { PrApprovalEligibility } from '@/lib/admin/local-ai-hub/pr-approval-eligibility';
import type { LocalAiPullFileDiff } from '@/lib/admin/local-ai-hub/pull-diff';
import type { ReviewVerdictOutcome } from '@/lib/admin/local-ai-hub/verdict-parser';

export type LocalAiFinishedRow = {
  taskId: number;
  title: string;
  failed: boolean;
  failureComment: string | null;
  pr: {
    number: number;
    title: string;
    url: string;
    state: string;
    merged: boolean;
    headSha: string;
    headRef: string;
    mergeable: boolean | null;
  } | null;
  prError: string | null;
  ci: CiRollup | null;
  ciError: string | null;
  pixel: ReviewVerdictOutcome;
  friction: ReviewVerdictOutcome;
  localReview: ReviewVerdictOutcome;
  previewUrl: string | null;
  files: LocalAiPullFileDiff[];
  filesError: string | null;
  approval: PrApprovalEligibility;
};

export type LocalAiSuggestionRow = {
  taskId: number;
  title: string;
  description: string;
};

export type LocalAiOverviewResult =
  | { ok: false; kind: 'config'; missing: string[] }
  | {
      ok: true;
      ferdig: LocalAiFinishedRow[];
      forslag: LocalAiSuggestionRow[];
      partialErrors: string[];
    };