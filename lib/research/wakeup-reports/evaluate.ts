import type { WakeupReportConfig } from '@/lib/research/wakeup-reports/config';
import { evaluateWakeupAgreement } from '@/lib/research/wakeup-reports/agreement';
import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';
import type {
  WakeupCriterionResult,
  WakeupReportEvaluation,
} from '@/lib/research/wakeup-reports/types';

export type WakeupCoverageSignals = {
  hasBlockingPoll: boolean;
  openHearingOnIssue: boolean;
  stortingetIssueInTreatment: boolean;
};

export function resolveEngagementMetric(input: {
  packageEngasjement: number | null;
  analyzedCommentCount: number | null;
  maxRedditComments: number;
  maxRedditScore: number;
}): number {
  if (input.packageEngasjement != null && input.packageEngasjement > 0) {
    return input.packageEngasjement;
  }
  if (input.analyzedCommentCount != null && input.analyzedCommentCount > 0) {
    return input.analyzedCommentCount;
  }
  return Math.max(input.maxRedditComments, input.maxRedditScore);
}

export function evaluateLocalCoverage(
  signals: WakeupCoverageSignals,
): WakeupCriterionResult {
  const blocked =
    signals.hasBlockingPoll ||
    signals.openHearingOnIssue ||
    signals.stortingetIssueInTreatment;

  const reasons: string[] = [];
  if (signals.hasBlockingPoll) reasons.push('aktiv avstemning');
  if (signals.openHearingOnIssue) reasons.push('åpen høring');
  if (signals.stortingetIssueInTreatment) reasons.push('sak under behandling');

  return {
    id: 'no_local_coverage',
    status: blocked ? 'not_met' : 'met',
    label: 'Ingen sak, høring eller avstemning',
    detail: blocked ? `Fant: ${reasons.join(', ')}` : 'Ingen treff hos oss på foreslått sak',
    value: blocked ? reasons.join(', ') : null,
  };
}

export function evaluateWakeupReport(input: {
  debatePackage: ParsedDebatePackageMetrics | null;
  packageEngasjement: number | null;
  coverage: WakeupCoverageSignals;
  maxRedditComments: number;
  maxRedditScore: number;
  seriousnessScore: number;
  alreadyDispatched: boolean;
  config: WakeupReportConfig;
}): WakeupReportEvaluation {
  const criteria: WakeupCriterionResult[] = [];

  const packageMetrics =
    input.debatePackage ??
    ({ analyzedCommentCount: null, standpoints: [] } satisfies ParsedDebatePackageMetrics);

  const agreement = evaluateWakeupAgreement({
    packageMetrics,
    minDominantSharePct: input.config.minDominantSharePct,
    minAnalyzedCommentCount: input.config.minAnalyzedCommentCount,
  });

  if (agreement.status === 'missing_data') {
    criteria.push({
      id: 'agreement',
      status: 'missing_data',
      label: 'Høy enighet',
      detail:
        agreement.reason === 'no_share_pct'
          ? 'Mangler andeler (share_pct) i debattoppsummering'
          : 'For få analyserte kommentarer for enighetsdata',
      value: null,
    });
  } else if (agreement.status === 'fail') {
    criteria.push({
      id: 'agreement',
      status: 'not_met',
      label: 'Høy enighet',
      detail: `Sterkeste standpunkt ${agreement.maxSharePct.toFixed(0)} % (terskel ${input.config.minDominantSharePct} %)`,
      value: agreement.maxSharePct,
    });
  } else {
    criteria.push({
      id: 'agreement',
      status: 'met',
      label: 'Høy enighet',
      detail: `Sterkeste standpunkt ${agreement.maxSharePct.toFixed(0)} %`,
      value: agreement.maxSharePct,
    });
  }

  const engagement = resolveEngagementMetric({
    packageEngasjement: input.packageEngasjement,
    analyzedCommentCount: packageMetrics.analyzedCommentCount,
    maxRedditComments: input.maxRedditComments,
    maxRedditScore: input.maxRedditScore,
  });

  const engagementMet = engagement >= input.config.minEngagement;
  criteria.push({
    id: 'engagement',
    status: engagementMet ? 'met' : 'not_met',
    label: 'Engasjement',
    detail: `${engagement} (minst ${input.config.minEngagement})`,
    value: engagement,
  });

  criteria.push(evaluateLocalCoverage(input.coverage));

  criteria.push({
    id: 'webhook_dispatched',
    status: input.alreadyDispatched ? 'met' : 'not_met',
    label: 'Webhook sendt',
    detail: input.alreadyDispatched
      ? 'Rapportutkast er allerede bestilt for denne perioden'
      : 'Ikke sendt ennå',
    value: input.alreadyDispatched ? 'ja' : 'nei',
  });

  const eligibleForWebhook =
    agreement.status === 'pass' &&
    engagementMet &&
    criteria.find((c) => c.id === 'no_local_coverage')?.status === 'met' &&
    !input.alreadyDispatched;

  return {
    criteria,
    eligibleForWebhook,
    agreement,
    engagement,
    seriousnessScore: input.seriousnessScore,
  };
}