import assert from 'node:assert/strict';
import { evaluateWakeupAgreement } from '@/lib/research/wakeup-reports/agreement';

const metrics = {
  analyzedCommentCount: 120,
  standpoints: [
    { label: 'Ja', approxCommentCount: '100', sharePct: 88 },
    { label: 'Nei', approxCommentCount: '20', sharePct: 12 },
  ],
};

const pass = evaluateWakeupAgreement({
  packageMetrics: metrics,
  minDominantSharePct: 85,
  minAnalyzedCommentCount: 20,
});
assert.equal(pass.status, 'pass');
if (pass.status === 'pass') {
  assert.equal(pass.maxSharePct, 88);
  assert.equal(pass.andelPerStandpunkt.Ja, 88);
}

const fail = evaluateWakeupAgreement({
  packageMetrics: metrics,
  minDominantSharePct: 90,
  minAnalyzedCommentCount: 20,
});
assert.equal(fail.status, 'fail');

console.log('lib/research/wakeup-reports/agreement.test.ts ok');