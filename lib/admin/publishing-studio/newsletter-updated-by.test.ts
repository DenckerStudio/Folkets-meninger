import assert from 'node:assert/strict';
import { automaticNewsletterUpdatedBy } from '@/lib/admin/publishing-studio/newsletter-automatic-patch';

assert.equal(automaticNewsletterUpdatedBy(undefined), null);
assert.equal(automaticNewsletterUpdatedBy(null), null);
assert.equal(automaticNewsletterUpdatedBy(''), null);
assert.equal(automaticNewsletterUpdatedBy('   '), null);
assert.equal(
  automaticNewsletterUpdatedBy('11111111-1111-4111-8111-111111111111'),
  '11111111-1111-4111-8111-111111111111',
);

console.log('lib/admin/publishing-studio/newsletter-updated-by.test.ts: ok');