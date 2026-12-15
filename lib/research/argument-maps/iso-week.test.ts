import assert from 'node:assert/strict';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';

assert.equal(isoWeekFromWeekStart('2026-12-08'), '2026-W50');
assert.equal(isoWeekFromWeekStart('2026-01-05'), '2026-W02');
assert.equal(isoWeekFromWeekStart('ikke-dato'), null);

console.log('lib/research/argument-maps/iso-week.test.ts ok');