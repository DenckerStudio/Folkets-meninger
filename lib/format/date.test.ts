import assert from 'node:assert/strict';
import {
  APP_TIME_ZONE,
  calendarDayKeyFromStoredValue,
  formatCalendarDayKeyNb,
  formatDateTime,
  formatNorwegianDateForDisplay,
  formatNorwegianDateTimeForDisplay,
  formatPollDeadline,
  osloCalendarDaysBetween,
  osloCalendarDayNumber,
} from './date';

assert.equal(APP_TIME_ZONE, 'Europe/Oslo');

const winterUtc = '2026-12-07T22:59:00Z';
assert.equal(
  formatPollDeadline(winterUtc),
  formatDateTime(winterUtc, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Oslo',
  }),
);
assert.match(formatPollDeadline(winterUtc) ?? '', /23:59/, 'vintertid UTC+1 fra UTC 22:59Z');

const summerUtc = '2026-06-15T21:30:00Z';
assert.match(formatPollDeadline(summerUtc) ?? '', /23:30/, 'sommertid UTC+2 fra UTC 21:30Z');

const osloMidnightUtc = new Date('2026-12-07T23:30:00Z');
const osloNextDayUtc = new Date('2026-12-08T00:30:00Z');
assert.equal(
  osloCalendarDayNumber(osloMidnightUtc),
  osloCalendarDayNumber(osloNextDayUtc),
  'samme kalenderdag i Oslo tross UTC-skifte',
);

const diff = osloCalendarDaysBetween(
  new Date('2026-12-07T12:00:00Z'),
  new Date('2026-12-08T12:00:00Z'),
);
assert.equal(diff, 1);

const fossilDeadlineZ = '2027-01-07T23:59:59Z';
const fossilDeadlineOffset = '2027-01-07T23:59:59+00:00';
const fossilDeadlineFrac = '2027-01-07T23:59:59.20575+00:00';

for (const fossilDeadline of [fossilDeadlineZ, fossilDeadlineOffset, fossilDeadlineFrac]) {
  assert.equal(calendarDayKeyFromStoredValue(fossilDeadline), '2027-01-07', fossilDeadline);
  assert.match(formatNorwegianDateForDisplay(fossilDeadline), /7\. januar 2027/, fossilDeadline);
  assert.doesNotMatch(formatNorwegianDateForDisplay(fossilDeadline), /8\. januar/, fossilDeadline);
}

assert.equal(formatCalendarDayKeyNb('2027-01-07'), '7. januar 2027');

const postgrestInstant = '2026-12-25T11:31:42.20575+00:00';
assert.equal(calendarDayKeyFromStoredValue(postgrestInstant), null);
assert.match(formatNorwegianDateForDisplay(postgrestInstant), /25\. desember 2026/);
assert.match(formatNorwegianDateTimeForDisplay(postgrestInstant), /12:31/);

assert.equal(formatNorwegianDateForDisplay('2027-01-07'), formatCalendarDayKeyNb('2027-01-07'));

const summerEvent = '2026-06-15T14:30:00Z';
assert.match(formatNorwegianDateForDisplay(summerEvent), /15\. juni 2026/);
assert.match(formatNorwegianDateTimeForDisplay(summerEvent), /16:30/);

const winterEvent = '2026-12-07T14:30:00Z';
assert.match(formatNorwegianDateTimeForDisplay(winterEvent), /15:30/);

console.log('lib/format/date.test.ts: ok');