import assert from 'node:assert/strict';
import {
  formatNokAmount,
  formatSupportPoolAmountLine,
  formatSupportPoolPercent,
  supportPoolRemainingMessage,
  visualFillPercent,
} from '@/lib/stemme-plus/support-pool-format';

assert.equal(formatNokAmount(24000), '24\u00a0000 kr');
assert.equal(formatSupportPoolAmountLine(24000, 48000), '24\u00a0000 kr / 48\u00a0000 kr');
assert.equal(formatSupportPoolPercent(72), '72 %');
assert.equal(formatSupportPoolPercent(100.4), '100,4 %');
assert.equal(visualFillPercent(0), 0);
assert.equal(visualFillPercent(72), 72);
assert.equal(visualFillPercent(140), 100);
assert.match(supportPoolRemainingMessage(12000, 75), /12\u00a0000 kr/);
assert.equal(supportPoolRemainingMessage(0, 100), 'Målet er nådd!');

console.log('lib/stemme-plus/support-pool-format.test.ts: ok');