/**
 * Konfigurerbar terskel for automatisk forslag om avstemning (kun utkast + varsel).
 */
export type PollThresholdConfig = {
  /** Bredde: minst N ulike tråder/kilder i vinduet. */
  minDistinctSources: number;
  breadthWindowDays: number;
  /** Seriøsitet: snittrelevans (1–5) blant signaler i vinduet. */
  minAverageRelevance: number;
  /** Vekst: nylig aktivitet vs. tidligere baseline-perioder. */
  growthRecentDays: number;
  growthBaselinePeriodCount: number;
  growthMinFactor: number;
  /** Uenighet: ingen standpunkt over denne andelen (%). */
  maxDominantSharePct: number;
  /** Minst så mange analyserte kommentarer for uenighetsdata. */
  minAnalyzedCommentCount: number;
  /** Ingen avsluttet avstemning om samme tema siste N dager. */
  cooldownAfterClosedPollDays: number;
  /** Maks varsler per kalenderuke (mandag–søndag). */
  maxAlertsPerWeek: number;
  /** Ekstra scorevekting. */
  bonusStortingetIssueUnderTreatment: number;
  bonusOpenHearing: number;
  /** Brukersignal veies tyngst i kompositts score. */
  userSignalWeight: number;
  redditSignalWeight: number;
  actionSourceWeight: number;
  /** Eksterne signaler (RSS, høring, kalender) i breddevinduet. */
  externalSignalWeight: number;
};

export const DEFAULT_POLL_THRESHOLD_CONFIG: PollThresholdConfig = {
  minDistinctSources: 3,
  breadthWindowDays: 14,
  minAverageRelevance: 4,
  growthRecentDays: 7,
  growthBaselinePeriodCount: 3,
  growthMinFactor: 1.5,
  maxDominantSharePct: 75,
  minAnalyzedCommentCount: 20,
  cooldownAfterClosedPollDays: 30,
  maxAlertsPerWeek: 3,
  bonusStortingetIssueUnderTreatment: 15,
  bonusOpenHearing: 10,
  userSignalWeight: 3,
  redditSignalWeight: 1,
  actionSourceWeight: 1,
  externalSignalWeight: 1,
};

export function resolvePollThresholdConfig(
  partial?: Partial<PollThresholdConfig>,
): PollThresholdConfig {
  return { ...DEFAULT_POLL_THRESHOLD_CONFIG, ...partial };
}