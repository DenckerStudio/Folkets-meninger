import assert from 'node:assert/strict';
import { textPresentsExpiredDeadline } from '@/lib/admin/publishing-studio/some-motor/expired-deadline-guard';

const now = new Date('2026-12-29T12:00:00Z');

assert.equal(
  textPresentsExpiredDeadline('Fristen for innspill er 13. januar 2026.', now),
  'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.',
);
assert.equal(
  textPresentsExpiredDeadline('med høringsfrist 13. januar 2026.', now),
  'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.',
);
assert.equal(textPresentsExpiredDeadline('Stortinget vedtok endringen 10. november 2026.', now), null);
assert.equal(textPresentsExpiredDeadline('Høringsfristen er 15. mars 2027.', now), null);

console.log('lib/admin/publishing-studio/some-motor/expired-deadline-guard.test.ts: ok');