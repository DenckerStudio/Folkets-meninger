import type { PollThresholdConfig } from '@/lib/polls/threshold/config';
import {
  evaluateDebateDisagreement,
  type ParsedDebatePackageMetrics,
} from '@/lib/research/debate-summaries/standpoint-metrics';
import type {
  PollThresholdCriterionResult,
  PollThresholdDisagreementInput,
  PollThresholdEvaluation,
  PollThresholdTopicSignals,
} from '@/lib/polls/threshold/types';

export function evaluateBreadth(
  signals: Pick<PollThresholdTopicSignals, 'distinctSourceKeys'>,
  config: Pick<PollThresholdConfig, 'minDistinctSources'>,
): PollThresholdCriterionResult {
  const count = signals.distinctSourceKeys.length;
  const met = count >= config.minDistinctSources;
  return {
    id: 'breadth',
    status: met ? 'met' : 'not_met',
    label: 'Bredde',
    detail: `${count} av minst ${config.minDistinctSources} kilder/tråder`,
    value: count,
  };
}

export function evaluateSeriousness(
  signals: Pick<PollThresholdTopicSignals, 'averageRelevance' | 'signalCount'>,
  config: Pick<PollThresholdConfig, 'minAverageRelevance'>,
): PollThresholdCriterionResult {
  if (signals.signalCount === 0 || signals.averageRelevance === null) {
    return {
      id: 'seriousness',
      status: 'missing_data',
      label: 'Seriøsitet',
      detail: 'Mangler relevansdata på signaler',
      value: null,
    };
  }
  const avg = signals.averageRelevance;
  const met = avg >= config.minAverageRelevance;
  return {
    id: 'seriousness',
    status: met ? 'met' : 'not_met',
    label: 'Seriøsitet',
    detail: `Snittrelevans ${avg.toFixed(1)} av minst ${config.minAverageRelevance}`,
    value: avg,
  };
}

export function evaluateGrowth(
  signals: Pick<PollThresholdTopicSignals, 'recentActivity' | 'baselineActivity'>,
  config: Pick<PollThresholdConfig, 'growthMinFactor'>,
): PollThresholdCriterionResult {
  if (signals.baselineActivity === null || signals.baselineActivity <= 0) {
    return {
      id: 'growth',
      status: 'missing_data',
      label: 'Vekst',
      detail: 'Mangler historikk for sammenligning',
      value: null,
    };
  }
  const ratio = signals.recentActivity / signals.baselineActivity;
  const met = ratio >= config.growthMinFactor;
  return {
    id: 'growth',
    status: met ? 'met' : 'not_met',
    label: 'Vekst',
    detail: `Aktivitet ${ratio.toFixed(2)}× over normalnivå (terskel ${config.growthMinFactor}×)`,
    value: ratio,
  };
}

export function evaluateDisagreementCriterion(
  packageMetrics: ParsedDebatePackageMetrics | null,
  config: Pick<PollThresholdConfig, 'maxDominantSharePct' | 'minAnalyzedCommentCount'>,
): { criterion: PollThresholdCriterionResult; disagreement: PollThresholdDisagreementInput } {
  if (!packageMetrics) {
    return {
      disagreement: { kind: 'missing' },
      criterion: {
        id: 'disagreement',
        status: 'missing_data',
        label: 'Uenighet',
        detail: 'Mangler debattoppsummering',
        value: null,
      },
    };
  }

  const result = evaluateDebateDisagreement({
    packageMetrics,
    maxDominantSharePct: config.maxDominantSharePct,
    minAnalyzedCommentCount: config.minAnalyzedCommentCount,
  });

  if (result.status === 'missing_data') {
    return {
      disagreement: { kind: 'evaluated', maxSharePct: null, status: 'missing_data' },
      criterion: {
        id: 'disagreement',
        status: 'missing_data',
        label: 'Uenighet',
        detail: 'Mangler uenighetsdata',
        value: null,
      },
    };
  }

  const pass = result.status === 'pass';
  return {
    disagreement: {
      kind: 'evaluated',
      maxSharePct: result.maxSharePct,
      status: pass ? 'pass' : 'fail',
    },
    criterion: {
      id: 'disagreement',
      status: pass ? 'met' : 'not_met',
      label: 'Uenighet',
      detail: pass
        ? `Største side ${result.maxSharePct.toFixed(0)} % (maks ${config.maxDominantSharePct} %)`
        : `Dominerende side ${result.maxSharePct.toFixed(0)} % over grensen ${config.maxDominantSharePct} %`,
      value: result.maxSharePct,
    },
  };
}

export function evaluateNoBlockingPoll(
  signals: Pick<PollThresholdTopicSignals, 'hasBlockingPoll' | 'recentlyClosedPoll'>,
): PollThresholdCriterionResult {
  if (signals.hasBlockingPoll) {
    return {
      id: 'no_blocking_poll',
      status: 'not_met',
      label: 'Ingen aktiv avstemning',
      detail: 'Det finnes allerede en aktiv eller utkast-avstemning om temaet',
      value: null,
    };
  }
  if (signals.recentlyClosedPoll) {
    return {
      id: 'no_blocking_poll',
      status: 'not_met',
      label: 'Ingen aktiv avstemning',
      detail: 'En avstemning om temaet ble avsluttet nylig',
      value: null,
    };
  }
  return {
    id: 'no_blocking_poll',
    status: 'met',
    label: 'Ingen aktiv avstemning',
    detail: 'Ingen blokkerende avstemning',
    value: null,
  };
}

export function computeWeightedScore(
  signals: PollThresholdTopicSignals,
  config: PollThresholdConfig,
  criteria: PollThresholdCriterionResult[],
): number {
  let score = signals.seriousnessScore;
  if (signals.stortingetIssueInTreatment) {
    score += config.bonusStortingetIssueUnderTreatment;
  }
  if (signals.openHearingOnIssue) {
    score += config.bonusOpenHearing;
  }
  const metCount = criteria.filter((c) => c.status === 'met').length;
  score += metCount * 5;
  score += signals.distinctSourceKeys.length * 2;
  return Math.round(score);
}

/**
 * Alle kriterier unntatt uenighet må være oppfylt for varsel.
 * Uenighet mangler → ikke varsel, men kandidat vises.
 */
export function evaluatePollThreshold(input: {
  signals: PollThresholdTopicSignals;
  debatePackage: ParsedDebatePackageMetrics | null;
  alertsThisWeek: number;
  config: PollThresholdConfig;
}): PollThresholdEvaluation {
  const { disagreement, criterion: disagreementCriterion } = evaluateDisagreementCriterion(
    input.debatePackage,
    input.config,
  );

  const criteria: PollThresholdCriterionResult[] = [
    evaluateBreadth(input.signals, input.config),
    evaluateSeriousness(input.signals, input.config),
    evaluateGrowth(input.signals, input.config),
    disagreementCriterion,
    evaluateNoBlockingPoll(input.signals),
  ];

  const weeklyMet = input.alertsThisWeek < input.config.maxAlertsPerWeek;
  criteria.push({
    id: 'weekly_cap',
    status: weeklyMet ? 'met' : 'not_met',
    label: 'Ukentlig varselgrense',
    detail: weeklyMet
      ? `${input.alertsThisWeek} av maks ${input.config.maxAlertsPerWeek} varsler denne uken`
      : `Grensen på ${input.config.maxAlertsPerWeek} varsler per uke er nådd`,
    value: input.alertsThisWeek,
  });

  const disagreementOk =
    disagreement.kind === 'evaluated' && disagreement.status === 'pass';

  const coreMet = criteria
    .filter((c) => c.id !== 'disagreement' && c.id !== 'weekly_cap')
    .every((c) => c.status === 'met');

  const eligibleForAlert = coreMet && disagreementOk && weeklyMet;
  /** Vis i admin når kjernen er oppfylt (uenighet kan mangle eller blokke varsel). */
  const showAsCandidate = coreMet;

  return {
    criteria,
    eligibleForAlert,
    showAsCandidate,
    weightedScore: computeWeightedScore(input.signals, input.config, criteria),
    disagreement,
  };
}