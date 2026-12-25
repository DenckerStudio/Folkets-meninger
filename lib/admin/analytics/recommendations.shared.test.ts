import assert from 'node:assert/strict';
import {
  formatRecommendationMetricsLine,
  formatSignedPercent,
  groupRecommendationsByKind,
  parseAdminRecommendationsRpcPayload,
} from '@/lib/admin/analytics/recommendations.shared';
import type { AdminRecommendationItem } from '@/lib/admin/analytics/recommendations.types';

const sampleItems: AdminRecommendationItem[] = [
  {
    kind: 'issue',
    title: 'Sak A',
    reason: 'Grunn A',
    priority: 2,
    metrics: null,
    links: [],
    ref: null,
  },
  {
    kind: 'blog_topic',
    title: 'Blogg B',
    reason: 'Grunn B',
    priority: 1,
    metrics: null,
    links: [],
    ref: null,
  },
  {
    kind: 'issue',
    title: 'Sak C',
    reason: 'Grunn C',
    priority: 1,
    metrics: null,
    links: [],
    ref: null,
  },
  {
    kind: 'trend',
    title: 'Trend D',
    reason: 'Grunn D',
    priority: 3,
    metrics: null,
    links: [],
    ref: null,
  },
];

const parsed = parseAdminRecommendationsRpcPayload({
  id: 'id-1',
  run_date: '2026-12-14',
  generated_at: '2026-12-14T06:00:00+01:00',
  stored_at: '2026-12-14T05:05:00.000Z',
  period_days: 7,
  model: 'gemma4:12b-it-qat',
  items: [
    {
      kind: 'issue',
      title: 'En sak',
      reason: 'Grunn',
      priority: 1,
      ref: { type: 'issue', id: '200365' },
      links: [{ label: 'Sak', path: '/dashboard/utforsk' }],
    },
  ],
});
assert.ok(parsed);
assert.equal(parsed?.items[0]?.ref?.type, 'issue');
assert.equal(parsed?.items[0]?.ref?.id, '200365');

assert.equal(formatSignedPercent(139.6), '(+140 %)');
assert.equal(formatSignedPercent(12.4), '(+12 %)');

const grouped = groupRecommendationsByKind(sampleItems);
assert.equal(grouped.length, 3);
assert.deepEqual(
  grouped.map((g) => g.kind),
  ['blog_topic', 'issue', 'trend'],
);
assert.deepEqual(
  grouped.find((g) => g.kind === 'issue')?.items.map((i) => i.title),
  ['Sak C', 'Sak A'],
);

const metricsLine = formatRecommendationMetricsLine(
  {
    pageviews: 1234,
    visitors: null,
    changePct: 12,
    previousPageviews: null,
    pageviews30d: 9000,
    visitors30d: null,
  },
  7,
);
assert.ok(metricsLine);
assert.match(metricsLine, /1.234 visninger siste 7 d \(\+12 %\)/);
assert.match(metricsLine, /9.000 visninger siste 30 d/);

const noPercent = formatRecommendationMetricsLine(
  {
    pageviews: 100,
    visitors: null,
    changePct: null,
    previousPageviews: null,
    pageviews30d: null,
    visitors30d: null,
  },
  7,
);
assert.equal(noPercent, '100 visninger siste 7 d');

console.log('recommendations.shared.test.ts: ok');