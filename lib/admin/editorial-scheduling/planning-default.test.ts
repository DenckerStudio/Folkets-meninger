import assert from 'node:assert/strict';
import {
  defaultNextOsloMorningUtc,
  osloLocalDateTimeToUtcDate,
  utcIsoToOsloLocalInput,
} from '@/lib/format/oslo-datetime';

const anchor = new Date('2026-03-29T10:00:00Z');
const planned = defaultNextOsloMorningUtc(anchor, 8, 0);
assert.equal(
  utcIsoToOsloLocalInput(planned.toISOString()),
  '2026-03-30T08:00',
  'neste dag kl. 08:00 ved sommertidsskifte',
);

const parsed = osloLocalDateTimeToUtcDate('2026-03-30T08:00');
assert.ok(parsed);
assert.equal(parsed!.toISOString(), planned.toISOString());

console.log('lib/admin/editorial-scheduling/planning-default.test.ts: ok');