import assert from 'node:assert/strict';
import { evaluateWakeupReport } from '@/lib/research/wakeup-reports/evaluate';
import { DEFAULT_WAKEUP_REPORT_CONFIG } from '@/lib/research/wakeup-reports/config';

const debatePackage = {
  analyzedCommentCount: 250,
  standpoints: [
    { label: 'Endre', approxCommentCount: '200', sharePct: 90 },
    { label: 'Behold', approxCommentCount: '50', sharePct: 10 },
  ],
};

const eligible = evaluateWakeupReport({
  debatePackage,
  packageEngasjement: 300,
  coverage: {
    hasBlockingPoll: false,
    openHearingOnIssue: false,
    stortingetIssueInTreatment: false,
  },
  maxRedditComments: 400,
  maxRedditScore: 1200,
  seriousnessScore: 72,
  alreadyDispatched: false,
  config: DEFAULT_WAKEUP_REPORT_CONFIG,
});
assert.equal(eligible.eligibleForWebhook, true);

const blocked = evaluateWakeupReport({
  debatePackage,
  packageEngasjement: 300,
  coverage: {
    hasBlockingPoll: true,
    openHearingOnIssue: false,
    stortingetIssueInTreatment: false,
  },
  maxRedditComments: 400,
  maxRedditScore: 1200,
  seriousnessScore: 72,
  alreadyDispatched: false,
  config: DEFAULT_WAKEUP_REPORT_CONFIG,
});
assert.equal(blocked.eligibleForWebhook, false);

console.log('lib/research/wakeup-reports/evaluate.test.ts ok');