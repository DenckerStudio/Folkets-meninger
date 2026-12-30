import assert from 'node:assert/strict';
import {
  buildNyhetsbrevWeekWindow,
  inferNyhetsbrevWeekWindowMode,
  latestFridayEightBefore,
} from '@/lib/admin/nyhetsbrev/window';

const fridayMorning = new Date('2026-12-25T07:05:00.000Z');
const cronWindow = buildNyhetsbrevWeekWindow(fridayMorning, 'cron_friday');

assert.equal(cronWindow.mode, 'cron_friday');
assert.ok(cronWindow.start.getTime() < cronWindow.end.getTime());
assert.match(cronWindow.weekKey, /^auto-v2:\d{4}-\d{2}-\d{2}$/);
assert.equal(cronWindow.end.toISOString(), latestFridayEightBefore(fridayMorning).toISOString());

const wednesday = new Date('2026-12-30T07:30:00.000Z');
assert.equal(inferNyhetsbrevWeekWindowMode(wednesday), 'manual_rolling');
const midWeek = buildNyhetsbrevWeekWindow(wednesday, 'manual_rolling');
assert.equal(midWeek.mode, 'manual_rolling');
assert.equal(midWeek.weekKey, 'auto-v2:2026-12-25');
assert.equal(midWeek.end.toISOString(), wednesday.toISOString());
const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
assert.ok(Math.abs(midWeek.start.getTime() - (wednesday.getTime() - sevenDaysMs)) < 60_000);
assert.ok(midWeek.start.getTime() > new Date('2026-12-18T00:00:00.000Z').getTime());

const yearBoundaryCron = buildNyhetsbrevWeekWindow(
  new Date('2027-01-02T07:05:00.000Z'),
  'cron_friday',
);
assert.equal(yearBoundaryCron.weekKey, 'auto-v2:2027-01-01');
assert.ok(yearBoundaryCron.start.getTime() < yearBoundaryCron.end.getTime());

console.log('lib/admin/nyhetsbrev/window.test.ts: ok');