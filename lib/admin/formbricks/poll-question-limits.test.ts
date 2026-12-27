import assert from 'node:assert/strict';
import {
  FORMBRICKS_POLL_QUESTION_MAX,
  validateFormbricksPollQuestionLength,
} from '@/lib/admin/formbricks/poll-question-limits';
import { normalizeFormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';

assert.equal(FORMBRICKS_POLL_QUESTION_MAX, 130);
assert.equal(validateFormbricksPollQuestionLength('kort').ok, false);
assert.equal(validateFormbricksPollQuestionLength('a'.repeat(131)).ok, false);
assert.equal(validateFormbricksPollQuestionLength('a'.repeat(130)).ok, true);

const tooLong = normalizeFormbricksPollDraftFields({
  headline: 'Tema',
  question: 'x'.repeat(131),
  summary: 'Sammendrag som er langt nok her.',
});
assert.equal(tooLong.ok, false);
if (!tooLong.ok) {
  assert.match(tooLong.error, /maks 130 tegn/);
}

console.log('lib/admin/formbricks/poll-question-limits.test.ts: ok');