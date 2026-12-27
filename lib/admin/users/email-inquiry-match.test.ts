import assert from 'node:assert/strict';
import {
  emailMatchesInquiry,
  inquiryEmailLookupValues,
  normalizeInquiryEmail,
} from '@/lib/admin/users/email-inquiry-match';

assert.equal(normalizeInquiryEmail('  A@B.COM '), 'a@b.com');
assert.deepEqual(inquiryEmailLookupValues('  A@B.COM '), ['a@b.com', 'A@B.COM']);
assert.deepEqual(inquiryEmailLookupValues('user*@example.com'), ['user*@example.com']);

const target = normalizeInquiryEmail('user_x@example.com');
assert.equal(emailMatchesInquiry('user_x@example.com', target), true);
assert.equal(emailMatchesInquiry('USER_X@example.com', target), true);
assert.equal(emailMatchesInquiry('userx@example.com', target), false);
assert.equal(emailMatchesInquiry('user@example.com', target), false);

console.log('lib/admin/users/email-inquiry-match.test.ts: ok');