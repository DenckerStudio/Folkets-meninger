import assert from 'node:assert/strict';
import {
  bucketEditorialQueueByOsloWeek,
  buildOsloWeekDays,
  startOfIsoWeekOslo,
} from '@/lib/admin/redaksjonspult/weekly-calendar';
import { osloCalendarDayKey } from '@/lib/format/date';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

const monday = startOfIsoWeekOslo(new Date('2026-12-24T15:00:00.000Z'));
const days = buildOsloWeekDays(monday);
assert.equal(days.length, 7);
assert.equal(days[0]?.weekdayIndex, 0);
assert.equal(days[6]?.weekdayIndex, 6);

const item: EditorialQueueItem = {
  key: 'blogginnlegg:x',
  contentType: 'blogginnlegg',
  contentId: 'x',
  title: 'Kalender-test',
  ingress: null,
  status: 'utkast',
  statusLabel: 'Utkast',
  updatedAt: '2026-12-24T10:00:00.000Z',
  calendarAt: '2026-12-24T10:00:00.000Z',
  sourceCount: 0,
  factReceiptReadiness: 'mangler',
  priority: 50,
  reviewHref: '#',
  hint: null,
};

const buckets = bucketEditorialQueueByOsloWeek([item], monday);
const dayKey = osloCalendarDayKey(item.calendarAt);
const matchBucket = buckets.find((bucket) => bucket.day.dayKey === dayKey);
assert.ok(matchBucket);
assert.equal(matchBucket.items.length, 1);

const outside = bucketEditorialQueueByOsloWeek(
  [{ ...item, calendarAt: '2026-12-01T10:00:00.000Z' }],
  monday,
);
const total = outside.reduce((sum, bucket) => sum + bucket.items.length, 0);
assert.equal(total, 0);

console.log('lib/admin/redaksjonspult/weekly-calendar.test.ts ok');