import assert from 'node:assert/strict';
import { DEFAULT_POLL_THRESHOLD_CONFIG } from '@/lib/polls/threshold/config';
import { computeWeightedScore, evaluatePollThreshold } from '@/lib/polls/threshold/evaluate';
import {
  deriveExternalThresholdBonuses,
  externalSignalsInBreadthWindow,
} from '@/lib/polls/threshold/external-signals/threshold';
import type { PollThresholdTopicSignals } from '@/lib/polls/threshold/types';
import type { TopicExternalSignalRow } from '@/lib/polls/threshold/external-signals/types';
import { buildDistinctSourceKeys } from '@/lib/polls/threshold/signals';

const nowMs = Date.parse('2026-12-15T12:00:00.000Z');
const issueId = '103102';

const rows: TopicExternalSignalRow[] = [
  {
    kind: 'regjeringen_horing',
    external_id: 'h1',
    title: 'Åpen høring',
    url: 'https://www.regjeringen.no/a',
    source: 'regjeringen',
    published_at: '2026-12-14T08:00:00.000Z',
    deadline_at: '2027-02-01T00:00:00.000Z',
    related_issue_ids: [issueId],
  },
  {
    kind: 'stortinget_kalender',
    external_id: 'k1',
    title: 'Behandling i komité',
    url: 'https://www.stortinget.no/b',
    source: 'stortinget',
    published_at: '2026-12-13T08:00:00.000Z',
    deadline_at: null,
    related_issue_ids: [issueId],
  },
  {
    kind: 'rss_headline',
    external_id: 'r1',
    title: 'Nyhet',
    url: 'https://example.com/c',
    source: 'nrk',
    published_at: '2026-11-01T08:00:00.000Z',
    deadline_at: null,
    related_issue_ids: [issueId],
  },
];

const bonuses = deriveExternalThresholdBonuses(rows, issueId, nowMs);
assert.equal(bonuses.openHearing, true);
assert.equal(bonuses.stortingetCalendarLinked, true);

const inWindow = externalSignalsInBreadthWindow(
  rows,
  issueId,
  nowMs,
  DEFAULT_POLL_THRESHOLD_CONFIG.breadthWindowDays,
);
assert.equal(inWindow.length, 2);

const breadthKeys = buildDistinctSourceKeys({
  redditInWindow: [],
  actionInWindow: [],
  externalInWindow: inWindow,
  opinionsInWindow: [],
  userWeight: 1,
  redditWeight: 1,
  actionWeight: 1,
  externalWeight: DEFAULT_POLL_THRESHOLD_CONFIG.externalSignalWeight,
});
assert.equal(breadthKeys.length, 2);

const baseSignals = (): PollThresholdTopicSignals => ({
  distinctSourceKeys: breadthKeys,
  averageRelevance: 4.5,
  signalCount: 1,
  seriousnessScore: 50,
  recentActivity: 10,
  baselineActivity: 5,
  hasBlockingPoll: false,
  recentlyClosedPoll: false,
  stortingetIssueInTreatment: bonuses.stortingetCalendarLinked,
  openHearingOnIssue: bonuses.openHearing,
});

const withoutBonus = computeWeightedScore(
  { ...baseSignals(), stortingetIssueInTreatment: false, openHearingOnIssue: false },
  DEFAULT_POLL_THRESHOLD_CONFIG,
  [],
);
const withBonus = computeWeightedScore(baseSignals(), DEFAULT_POLL_THRESHOLD_CONFIG, []);
assert.ok(
  withBonus >=
    withoutBonus +
      DEFAULT_POLL_THRESHOLD_CONFIG.bonusStortingetIssueUnderTreatment +
      DEFAULT_POLL_THRESHOLD_CONFIG.bonusOpenHearing,
);

const evaluation = evaluatePollThreshold({
  signals: baseSignals(),
  debatePackage: {
    standpoints: [{ label: 'A', approxCommentCount: '50', sharePct: 40 }],
    analyzedCommentCount: 100,
  },
  alertsThisWeek: 0,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
});
assert.equal(evaluation.criteria.find((c) => c.id === 'breadth')?.status, 'not_met');

console.log('lib/polls/threshold/external-signals/threshold.test.ts ok');