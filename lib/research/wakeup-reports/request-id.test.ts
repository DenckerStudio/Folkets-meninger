import assert from 'node:assert/strict';
import { buildWakeupReportRequestId } from '@/lib/research/wakeup-reports/request-id';

const topicId = '00000000-0000-4000-8000-000000000101';
const now = new Date('2026-12-15T12:00:00.000Z');

const a = buildWakeupReportRequestId({
  researchTopicId: topicId,
  now,
  windowDays: 7,
});
const b = buildWakeupReportRequestId({
  researchTopicId: topicId,
  now: new Date('2026-12-16T08:00:00.000Z'),
  windowDays: 7,
});
const c = buildWakeupReportRequestId({
  researchTopicId: topicId,
  now: new Date('2026-12-22T08:00:00.000Z'),
  windowDays: 7,
});

assert.equal(a, b);
assert.notEqual(a, c);
assert.match(a, /^wakeup-[0-9a-f]{32}$/);

console.log('lib/research/wakeup-reports/request-id.test.ts ok');