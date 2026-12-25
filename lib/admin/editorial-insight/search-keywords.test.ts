import assert from 'node:assert/strict';
import {
  extractSearchKeywordsFromPathMetrics,
  mergeEditorialInsightSearchKeywords,
  parseSearchKeywordFromPathOrUrl,
} from '@/lib/admin/editorial-insight/search-keywords';

assert.equal(parseSearchKeywordFromPathOrUrl('/dashboard/sok?q=klima'), 'klima');
assert.equal(parseSearchKeywordFromPathOrUrl('a'), null);

const fromPaths = extractSearchKeywordsFromPathMetrics(
  [{ path: '/dashboard/sok?q=Storting', views: 3 }],
  'umami',
);
assert.equal(fromPaths[0]?.keyword, 'storting');

const merged = mergeEditorialInsightSearchKeywords([
  { keyword: 'klima', hits: 2, source: 'rybbit' },
  { keyword: 'KLIMA', hits: 5, source: 'umami' },
]);
assert.equal(merged.length, 1);
assert.equal(merged[0]?.hits, 5);

console.log('lib/admin/editorial-insight/search-keywords.test.ts: ok');