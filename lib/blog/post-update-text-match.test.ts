import assert from 'node:assert/strict';
import {
  corpusContainsExactNumericToken,
  numbersMentionedForAuthorityCheck,
} from '@/lib/blog/post-update-text-match';

assert.equal(corpusContainsExactNumericToken('forslag nr. 1 fra H', '1'), true);
assert.equal(corpusContainsExactNumericToken('antall_mot: 19', '19'), true);
assert.equal(corpusContainsExactNumericToken('21 192 972 000 kroner', '21192972000'), true);
assert.equal(corpusContainsExactNumericToken('21 192 972 000 kroner', '957630102000'), false);

const nrList = numbersMentionedForAuthorityCheck('forslag nr. 1, 2 og 3 ble avvist');
assert.deepEqual([...nrList].sort(), ['1', '2', '3']);

const nrRange = numbersMentionedForAuthorityCheck('forslag nr. 1–4 fra FrP');
assert.deepEqual([...nrRange].sort(), ['1', '2', '3', '4']);

console.log('post-update-text-match.test.ts: ok');