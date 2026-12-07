import assert from 'node:assert/strict';
import {
  buildTimeBuckets,
  computePeriodTrend,
  formatTrendLabel,
  isAdminStatsPeriodDays,
  periodWindowBounds,
  resolveSeriesGranularity,
} from '@/lib/admin/analytics/period-trend';

assert.equal(isAdminStatsPeriodDays(7), true);
assert.equal(isAdminStatsPeriodDays(30), true);
assert.equal(isAdminStatsPeriodDays(90), true);
assert.equal(isAdminStatsPeriodDays(14), false);

assert.deepEqual(computePeriodTrend(10, 5), {
  current: 10,
  previous: 5,
  delta: 5,
  percentChange: 100,
});

assert.deepEqual(computePeriodTrend(0, 0), {
  current: 0,
  previous: 0,
  delta: 0,
  percentChange: 0,
});

assert.deepEqual(computePeriodTrend(3, 0), {
  current: 3,
  previous: 0,
  delta: 3,
  percentChange: null,
});

assert.match(formatTrendLabel(computePeriodTrend(3, 0)), /Ny aktivitet/);
assert.equal(formatTrendLabel(computePeriodTrend(20, 10)), '+100 % mot forrige periode');
assert.equal(formatTrendLabel(computePeriodTrend(542, 6)), '+536 mot forrige periode');
assert.doesNotMatch(formatTrendLabel(computePeriodTrend(542, 6)), /%/);
assert.equal(formatTrendLabel(computePeriodTrend(11, 9)), '+2 mot forrige periode');

assert.equal(resolveSeriesGranularity(7), 'day');
assert.equal(resolveSeriesGranularity(30), 'day');
assert.equal(resolveSeriesGranularity(90), 'week');

const fixedNow = new Date('2026-06-15T12:00:00.000Z');
const buckets7 = buildTimeBuckets(7, fixedNow);
assert.equal(buckets7.length, 7);
assert.equal(buckets7[0]?.key, '2026-06-09');

const buckets90 = buildTimeBuckets(90, fixedNow);
assert.ok(buckets90.length >= 12 && buckets90.length <= 14);

const win = periodWindowBounds(7, fixedNow);
assert.equal(win.currentFrom.toISOString(), '2026-06-08T12:00:00.000Z');
assert.equal(win.previousTo.toISOString(), win.currentFrom.toISOString());

console.log('lib/admin/analytics/period-trend.test.ts: ok');