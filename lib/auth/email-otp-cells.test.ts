import assert from 'node:assert/strict';
import {
  applyOtpBackspace,
  applyOtpCellInput,
  cellsToOtp,
  distributeOtpDigits,
  otpToCells,
} from '@/lib/auth/email-otp-cells';

assert.deepEqual(otpToCells('12 34-56'), ['1', '2', '3', '4', '5', '6']);
assert.equal(cellsToOtp(['1', '2', '3', '4', '5', '6']), '123456');

const fromPaste = distributeOtpDigits('123 456', 0, otpToCells(''));
assert.equal(cellsToOtp(fromPaste.cells), '123456');

const midPaste = distributeOtpDigits('456', 3, otpToCells('123'));
assert.deepEqual(midPaste.cells, ['1', '2', '3', '4', '5', '6']);

const multiChange = applyOtpCellInput(0, '123456', otpToCells(''));
assert.equal(cellsToOtp(multiChange!.cells), '123456');

const backspace = applyOtpBackspace(2, otpToCells('123'));
assert.deepEqual(backspace.cells, ['1', '2', '', '', '', '']);

console.log('lib/auth/email-otp-cells.test.ts: ok');