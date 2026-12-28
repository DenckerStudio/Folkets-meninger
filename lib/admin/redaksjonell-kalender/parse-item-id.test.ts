import assert from 'node:assert/strict';
import { parseEditorialCalendarItemId } from '@/lib/admin/redaksjonell-kalender/parse-item-id';

assert.deepEqual(parseEditorialCalendarItemId('some:abc-123'), {
  channel: 'some',
  source: 'postiz',
  postizId: 'abc-123',
});
assert.deepEqual(parseEditorialCalendarItemId('some:local:draft-uuid'), {
  channel: 'some',
  source: 'local_draft',
  draftId: 'draft-uuid',
});
assert.deepEqual(parseEditorialCalendarItemId('nyhetsbrev:local:nl-1'), {
  channel: 'nyhetsbrev',
  source: 'local_draft',
  draftId: 'nl-1',
});
assert.equal(parseEditorialCalendarItemId('invalid'), null);

console.log('lib/admin/redaksjonell-kalender/parse-item-id.test.ts: ok');