import assert from 'node:assert/strict';
import { parseOpsNotificationBody } from '@/lib/ops/notifications-schema';

const ok = parseOpsNotificationBody({
  userId: '00000000-0000-4000-8000-000000000001',
  type: 'hearing_deadline_soon',
  channel: 'categories',
  title: 'Høringsfrist',
  body: 'Om 3 dager',
});

assert.equal(ok.ok, true);
if (ok.ok) {
  assert.equal(ok.input.delivery, 'both');
}

const bad = parseOpsNotificationBody({ title: 'x' });
assert.equal(bad.ok, false);

console.log('lib/ops/notifications-schema.test.ts: ok');