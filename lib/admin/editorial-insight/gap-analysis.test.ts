import assert from 'node:assert/strict';
import { analyzeContentGap } from '@/lib/admin/editorial-insight/gap-analysis';

const coverage = {
  blogSlugs: new Set(['klima']),
  blogRecentIssueIds: new Set<string>(),
  glossarySlugs: new Set(['storting']),
  pollIssueIds: new Set(['99']),
  blogPublishedAfterMs: Date.now() - 60 * 24 * 60 * 60 * 1000,
};

const low = analyzeContentGap({
  path: '/dashboard/sak/100',
  kind: 'sak',
  views: 2,
  coverage,
});
assert.equal(low.hasGap, false);

const sakGap = analyzeContentGap({
  path: '/dashboard/sak/100',
  kind: 'sak',
  views: 40,
  coverage,
});
assert.equal(sakGap.hasGap, true);
assert.match(sakGap.summary, /blogginnlegg/);

const begrepGap = analyzeContentGap({
  path: '/begreper/valgomat',
  kind: 'begrep',
  views: 30,
  coverage,
});
assert.equal(begrepGap.hasGap, true);

console.log('lib/admin/editorial-insight/gap-analysis.test.ts: ok');