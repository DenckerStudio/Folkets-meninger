import assert from 'node:assert/strict';
import { mergeEditorialInsightTopPages } from '@/lib/admin/editorial-insight/merge-top-pages';

const merged = mergeEditorialInsightTopPages([
  { path: '/blogg/test', views: 10, source: 'umami' },
  { path: '/blogg/test/', views: 40, source: 'rybbit' },
  { path: '/dashboard/sak/123', views: 5, source: 'supabase' },
]);

assert.equal(merged.length, 2);
assert.equal(merged[0]?.path, '/blogg/test');
assert.equal(merged[0]?.views, 40);
assert.deepEqual(merged[0]?.sources.sort(), ['rybbit', 'umami']);

console.log('lib/admin/editorial-insight/merge-top-pages.test.ts: ok');