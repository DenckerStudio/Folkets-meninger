import assert from 'node:assert/strict';
import {
  norwegianDeadlineDatePassedInOslo,
  textPresentsExpiredDeadline,
} from '@/lib/admin/publishing-studio/some-motor/expired-deadline-guard';
import { parseNorwegianDate } from '@/lib/admin/publishing-studio/some-motor/norwegian-date';

/** Midday UTC = 13:00 Europe/Oslo on 29. desember. */
const now = new Date('2026-12-29T12:00:00.000Z');

assert.equal(
  textPresentsExpiredDeadline('Fristen for innspill er 13. januar 2026.', now),
  'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.',
);
assert.equal(
  textPresentsExpiredDeadline('med høringsfrist 13. januar 2026.', now),
  'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.',
);
assert.equal(
  textPresentsExpiredDeadline('Innspill sendes frem til 13. januar 2026.', now),
  'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.',
);
assert.equal(textPresentsExpiredDeadline('Stortinget vedtok endringen 10. november 2026.', now), null);
assert.equal(textPresentsExpiredDeadline('Høringsfristen er 15. mars 2027.', now), null);

const sameDayDeadline = parseNorwegianDate('29', 'desember', '2026');
assert(sameDayDeadline);
assert.equal(norwegianDeadlineDatePassedInOslo(sameDayDeadline!, now), false);
assert.equal(
  textPresentsExpiredDeadline('Fristen for innspill er 29. desember 2026.', now),
  null,
);

console.log('lib/admin/publishing-studio/some-motor/expired-deadline-guard.test.ts: ok');