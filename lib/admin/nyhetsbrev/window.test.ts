import assert from 'node:assert/strict';
import { buildNyhetsbrevWeekWindow } from '@/lib/admin/nyhetsbrev/window';

const fridayMorning = new Date('2026-12-25T07:05:00.000Z');
const window = buildNyhetsbrevWeekWindow(fridayMorning);

assert.ok(window.start.getTime() < window.end.getTime());
assert.match(window.label, /\d/);
assert.match(window.weekKey, /^auto-v2:\d{4}-\d{2}-\d{2}$/);
assert.equal(window.end.toISOString(), fridayMorning.toISOString());

const wednesday = new Date('2026-12-30T07:30:00.000Z');
const midWeek = buildNyhetsbrevWeekWindow(wednesday);
assert.equal(midWeek.weekKey, 'auto-v2:2026-12-25');
assert.ok(midWeek.start.getTime() < wednesday.getTime());

console.log('lib/admin/nyhetsbrev/window.test.ts: ok');