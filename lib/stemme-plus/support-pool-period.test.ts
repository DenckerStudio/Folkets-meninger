import assert from 'node:assert/strict';
import {
  formatSupportPoolPeriodStartLabel,
  isBeforeSupportPoolPeriodStart,
} from '@/lib/stemme-plus/support-pool-period';

assert.equal(
  isBeforeSupportPoolPeriodStart('2027-01-01T00:00:00.000Z', new Date('2026-12-29T12:00:00.000Z')),
  true,
);
assert.equal(
  isBeforeSupportPoolPeriodStart('2027-01-01T00:00:00.000Z', new Date('2027-01-02T12:00:00.000Z')),
  false,
);
assert.match(formatSupportPoolPeriodStartLabel('2027-01-01T00:00:00.000Z') ?? '', /2027/);

console.log('lib/stemme-plus/support-pool-period.test.ts ok');