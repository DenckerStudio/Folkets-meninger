import assert from 'node:assert/strict';
import {
  emailMatchesInquiry,
  escapePgIlikePattern,
  normalizeInquiryEmail,
} from '@/lib/admin/users/email-inquiry-match';

assert.equal(normalizeInquiryEmail('  A@B.COM '), 'a@b.com');
assert.equal(escapePgIlikePattern('a_b%c*d'), 'a\\_b\\%c\\*d');

const target = normalizeInquiryEmail('user_x@example.com');
assert.equal(emailMatchesInquiry('user_x@example.com', target), true);
assert.equal(emailMatchesInquiry('USER_X@example.com', target), true);
assert.equal(emailMatchesInquiry('userx@example.com', target), false);
assert.equal(emailMatchesInquiry('user@example.com', target), false);

console.log('lib/admin/users/email-inquiry-match.test.ts: ok');