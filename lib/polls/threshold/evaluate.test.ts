import assert from 'node:assert/strict';
import { DEFAULT_POLL_THRESHOLD_CONFIG } from '@/lib/polls/threshold/config';
import { evaluatePollThreshold } from '@/lib/polls/threshold/evaluate';
import type { PollThresholdTopicSignals } from '@/lib/polls/threshold/types';

const baseSignals = (): PollThresholdTopicSignals => ({
  distinctSourceKeys: ['a', 'b', 'c'],
  averageRelevance: 4.2,
  signalCount: 3,
  seriousnessScore: 72,
  recentActivity: 150,
  baselineActivity: 80,
  hasBlockingPoll: false,
  recentlyClosedPoll: false,
  stortingetIssueInTreatment: true,
  openHearingOnIssue: false,
});

const debate = {
  analyzedCommentCount: 80,
  standpoints: [
    { label: 'For', approxCommentCount: 'ca. 30', sharePct: 40 },
    { label: 'Mot', approxCommentCount: 'ca. 28', sharePct: 38 },
  ],
};

const allMet = evaluatePollThreshold({
  signals: baseSignals(),
  debatePackage: debate,
  alertsThisWeek: 0,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.equal(allMet.eligibleForAlert, true);
assert.equal(allMet.showAsCandidate, true);

const missingDisagreement = evaluatePollThreshold({
  signals: baseSignals(),
  debatePackage: { analyzedCommentCount: null, standpoints: debate.standpoints },
  alertsThisWeek: 0,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.equal(missingDisagreement.eligibleForAlert, false);
assert.equal(missingDisagreement.showAsCandidate, true);
const disagreementRow = missingDisagreement.criteria.find((c) => c.id === 'disagreement');
assert.equal(disagreementRow?.status, 'missing_data');

const weeklyCap = evaluatePollThreshold({
  signals: baseSignals(),
  debatePackage: debate,
  alertsThisWeek: DEFAULT_POLL_THRESHOLD_CONFIG.maxAlertsPerWeek,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.equal(weeklyCap.eligibleForAlert, false);

const lowBreadth = evaluatePollThreshold({
  signals: { ...baseSignals(), distinctSourceKeys: ['only-one'] },
  debatePackage: debate,
  alertsThisWeek: 0,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.equal(lowBreadth.eligibleForAlert, false);

const bonusScore = evaluatePollThreshold({
  signals: { ...baseSignals(), stortingetIssueInTreatment: false, openHearingOnIssue: true },
  debatePackage: debate,
  alertsThisWeek: 0,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.ok(bonusScore.weightedScore > 0);

console.log('lib/polls/threshold/evaluate.test.ts ok');