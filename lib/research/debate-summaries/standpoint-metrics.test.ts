import assert from 'node:assert/strict';
import {
  evaluateDebateDisagreement,
  parseDebatePackageMetrics,
} from '@/lib/research/debate-summaries/standpoint-metrics';

const metrics = parseDebatePackageMetrics({
  analyzedCommentCount: 120,
  standpoints: [
    { label: 'Ja', approx_comment_count: 'ca. 40', share_pct: 45 },
    { label: 'Nei', approx_comment_count: 'ca. 35', share_pct: 40 },
    { label: 'Usikker', approx_comment_count: 'ca. 10', share_pct: 15 },
  ],
});

const pass = evaluateDebateDisagreement({
  packageMetrics: metrics,
  maxDominantSharePct: 75,
  minAnalyzedCommentCount: 20,
});
assert.equal(pass.status, 'pass');

const fail = evaluateDebateDisagreement({
  packageMetrics: metrics,
  maxDominantSharePct: 40,
  minAnalyzedCommentCount: 20,
});
assert.equal(fail.status, 'fail');

const missingShares = evaluateDebateDisagreement({
  packageMetrics: parseDebatePackageMetrics({
    analyzedCommentCount: 50,
    standpoints: [{ label: 'A', approx_comment_count: 'mange' }],
  }),
  maxDominantSharePct: 75,
  minAnalyzedCommentCount: 20,
});
assert.equal(missingShares.status, 'missing_data');
assert.equal(missingShares.reason, 'no_share_pct');

const lowCount = evaluateDebateDisagreement({
  packageMetrics: parseDebatePackageMetrics({
    analyzedCommentCount: 5,
    standpoints: [{ label: 'A', approx_comment_count: 'mange', share_pct: 50 }],
  }),
  maxDominantSharePct: 75,
  minAnalyzedCommentCount: 20,
});
assert.equal(lowCount.status, 'missing_data');
assert.equal(lowCount.reason, 'low_analyzed_count');

console.log('lib/research/debate-summaries/standpoint-metrics.test.ts ok');