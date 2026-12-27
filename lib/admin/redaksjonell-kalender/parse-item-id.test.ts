import assert from 'node:assert/strict';
import { parseEditorialCalendarItemId } from '@/lib/admin/redaksjonell-kalender/parse-item-id';

assert.deepEqual(parseEditorialCalendarItemId('some:abc-123'), {
  channel: 'some',
  draftId: 'abc-123',
});
assert.equal(parseEditorialCalendarItemId('invalid'), null);

console.log('lib/admin/redaksjonell-kalender/parse-item-id.test.ts: ok');