import assert from 'node:assert/strict';
import {
  firstCompleteSentencesUpTo,
  splitSentences,
  truncatePostBodyToLimit,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';

assert.deepEqual(splitSentences('Første setning. Andre setning!'), [
  'Første setning.',
  'Andre setning!',
]);

const long =
  'Dette er en full setning som beskriver saken. Den andre setningen har mer detaljer om votering. En tredje setning som vi ikke trenger.';
const trimmed = firstCompleteSentencesUpTo(long, 80);
assert.ok(trimmed.length <= 80);
assert.ok(!trimmed.includes('…'));
assert.ok(trimmed.endsWith('.') || trimmed.endsWith('!') || trimmed.endsWith('?'));

const limitBody = truncatePostBodyToLimit(
  'Kort sats. En annen sats som er lang nok til å telle.',
  40,
  (s) => s.length,
);
assert.ok(limitBody.length <= 40);
assert.ok(!limitBody.includes('…'));

console.log('lib/admin/publishing-studio/some-motor/text-complete.test.ts: ok');