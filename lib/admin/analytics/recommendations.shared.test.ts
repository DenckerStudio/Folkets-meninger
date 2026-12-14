import assert from 'node:assert/strict';
import {
  formatRecommendationMetricsLine,
  groupRecommendationsByKind,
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
  },
  {
    kind: 'blog_topic',
    title: 'Blogg B',
    reason: 'Grunn B',
    priority: 1,
    metrics: null,
    links: [],
  },
  {
    kind: 'issue',
    title: 'Sak C',
    reason: 'Grunn C',
    priority: 1,
    metrics: null,
    links: [],
  },
  {
    kind: 'trend',
    title: 'Trend D',
    reason: 'Grunn D',
    priority: 3,
    metrics: null,
    links: [],
  },
];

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