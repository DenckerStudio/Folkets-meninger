import assert from 'node:assert/strict';
import {
  corpusContainsExactNumericToken,
  extractCanonicalNumberTokens,
  numbersMentionedForAuthorityCheck,
} from '@/lib/blog/post-update-text-match';

assert.equal(corpusContainsExactNumericToken('forslag nr. 1 fra H', '1'), true);
assert.equal(corpusContainsExactNumericToken('antall_mot: 19', '19'), true);
assert.equal(corpusContainsExactNumericToken('21 192 972 000 kroner', '21192972000'), true);
assert.equal(corpusContainsExactNumericToken('21 192 972 000 kroner', '957630102000'), false);
assert.equal(corpusContainsExactNumericToken('beløp 1 500 kroner', '1500'), true);

const yearAndAmount = extractCanonicalNumberTokens('statsbudsjettet 2027 og 100 kroner');
assert.ok(yearAndAmount.includes('100'));
assert.ok(!yearAndAmount.includes('027100'));
assert.ok(!yearAndAmount.includes('2027100'));
assert.deepEqual([...extractCanonicalNumberTokens('12 3456')].sort(), ['12', '3456'].sort());
assert.equal(corpusContainsExactNumericToken('antall_for: 85\nantall_mot: 100', '85100'), false);

const nrList = numbersMentionedForAuthorityCheck('forslag nr. 1, 2 og 3 ble avvist');
assert.deepEqual([...nrList].sort(), ['1', '2', '3']);

const nrRange = numbersMentionedForAuthorityCheck('forslag nr. 1–4 fra FrP');
assert.deepEqual([...nrRange].sort(), ['1', '2', '3', '4']);

const nrWide = numbersMentionedForAuthorityCheck('forslag nr. 1-20');
assert.ok(nrWide.includes('1') && nrWide.includes('20') && !nrWide.includes('10'));

const nrInvalid = numbersMentionedForAuthorityCheck('forslag nr. 999-3');
assert.ok(nrInvalid.includes('999') && nrInvalid.includes('3'));

console.log('post-update-text-match.test.ts: ok');