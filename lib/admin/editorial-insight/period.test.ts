import assert from 'node:assert/strict';
import {
  isEditorialInsightPeriodDays,
  parseEditorialInsightPeriodDays,
} from '@/lib/admin/editorial-insight/period';

assert.equal(parseEditorialInsightPeriodDays(null), 30);
assert.equal(parseEditorialInsightPeriodDays('7'), 7);
assert.equal(parseEditorialInsightPeriodDays('90'), 30);
assert.equal(isEditorialInsightPeriodDays(7), true);
assert.equal(isEditorialInsightPeriodDays(31), false);

console.log('lib/admin/editorial-insight/period.test.ts: ok');