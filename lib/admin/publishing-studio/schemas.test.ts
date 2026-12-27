import assert from 'node:assert/strict';
import { someDraftPatchSchema } from '@/lib/admin/publishing-studio/schemas';

const rejectOnly = someDraftPatchSchema.safeParse({ workflow_status: 'avvist' });
assert.equal(rejectOnly.success, true);
if (rejectOnly.success) {
  assert.equal(rejectOnly.data.workflow_status, 'avvist');
  assert.equal('body_text' in rejectOnly.data, false);
  assert.equal('hashtags' in rejectOnly.data, false);
}

const invalidLink = someDraftPatchSchema.safeParse({
  body_text: 'Hei.',
  link_url: 'ikke-en-url',
});
assert.equal(invalidLink.success, false);

console.log('lib/admin/publishing-studio/schemas.test.ts: ok');