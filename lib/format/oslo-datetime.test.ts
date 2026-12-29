import assert from 'node:assert/strict';
import {
  defaultNextOsloMorningUtc,
  defaultOsloPublishScheduleLocalInput,
  isInstantInOsloCalendarDay,
  osloLocalDateTimeToUtcDate,
  utcIsoToOsloLocalInput,
} from '@/lib/format/oslo-datetime';

const winterLocal = '2026-12-08T08:00';
const winterUtc = osloLocalDateTimeToUtcDate(winterLocal);
assert.ok(winterUtc);
assert.equal(winterUtc!.toISOString(), '2026-12-08T07:00:00.000Z');

const summerLocal = '2026-06-15T08:00';
const summerUtc = osloLocalDateTimeToUtcDate(summerLocal);
assert.ok(summerUtc);
assert.equal(summerUtc!.toISOString(), '2026-06-15T06:00:00.000Z');

assert.equal(
  utcIsoToOsloLocalInput('2026-12-08T07:00:00.000Z'),
  winterLocal,
  'round-trip vintertid',
);

const anchorWinter = new Date('2026-12-08T10:00:00Z');
const nextMorning = defaultNextOsloMorningUtc(anchorWinter, 8, 0);
assert.equal(
  utcIsoToOsloLocalInput(nextMorning.toISOString()),
  '2026-12-09T08:00',
  'neste dag kl. 08:00 Oslo fra 8. desember',
);

assert.equal(
  isInstantInOsloCalendarDay('2026-12-08T12:00:00Z', new Date('2026-12-08T10:00:00Z')),
  true,
);
assert.equal(
  isInstantInOsloCalendarDay('2026-12-07T22:00:00Z', new Date('2026-12-08T10:00:00Z')),
  false,
);

const afterMidnightOslo = new Date('2026-12-29T23:30:00.000Z');
assert.equal(
  defaultOsloPublishScheduleLocalInput(afterMidnightOslo),
  '2026-12-30T10:00',
  'ikke midnatt etter 00:30 Oslo',
);

const afternoonOslo = new Date('2026-12-29T13:00:00.000Z');
assert.equal(
  defaultOsloPublishScheduleLocalInput(afternoonOslo),
  '2026-12-29T16:00',
  '+2 timer innenfor dagtid',
);

console.log('lib/format/oslo-datetime.test.ts: ok');