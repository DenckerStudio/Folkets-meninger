import assert from 'node:assert/strict';
import {
  isCompleteEmailOtp,
  isValidEmailForOtp,
  mapEmailOtpError,
  normalizeEmailOtp,
} from '@/lib/auth/email-otp';

assert.equal(normalizeEmailOtp('12 34-56'), '123456');
assert.equal(isCompleteEmailOtp('123456'), true);
assert.equal(isCompleteEmailOtp('12345'), false);
assert.equal(isValidEmailForOtp('a@b.no'), true);
assert.equal(isValidEmailForOtp('bad'), false);
assert.match(mapEmailOtpError('Token has expired'), /utløpt/i);

console.log('lib/auth/email-otp.test.ts: ok');