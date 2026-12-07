import assert from 'node:assert/strict';
import {
  mapPlatformMetricsRpcPayload,
  mapRpcMetricSummary,
  mergePlatformSeriesFromRpc,
} from '@/lib/admin/analytics/platform-metrics.shared';

const fixedNow = new Date('2026-12-07T12:00:00.000Z');

const samplePayload = {
  generatedAt: '2026-12-07T12:00:00.000Z',
  periodDays: 7 as const,
  metrics: {
    users: { total: 100, current: 5, previous: 3 },
    votes: { total: 200, current: 10, previous: 20 },
    stances: { total: 50, current: 2, previous: 2 },
    issues: { total: 300, current: 1, previous: 0 },
  },
  series: [
    { key: '2026-12-01', users: 0, votes: 1, stances: 0, issues: 0 },
    { key: '2026-12-07', users: 2, votes: 3, stances: 1, issues: 0 },
  ],
};

const usersTrend = mapRpcMetricSummary(samplePayload.metrics.users);
assert.equal(usersTrend.periodCount, 5);
assert.equal(usersTrend.inPeriod?.delta, 2);

const mapped = mapPlatformMetricsRpcPayload(samplePayload, fixedNow);
assert.equal(mapped.metrics.users.total, 100);
assert.equal(mapped.metrics.votes.inPeriod?.percentChange, -50);
assert.equal(mapped.series.length, 7);
assert.equal(mapped.series[0]?.users, 0);
assert.equal(mapped.series[6]?.key, '2026-12-07');

const weekSeries = mergePlatformSeriesFromRpc(90, [], fixedNow);
assert.ok(weekSeries.length >= 12);
assert.equal(weekSeries.every((point) => typeof point.users === 'number'), true);

console.log('platform-metrics.test.ts: ok');