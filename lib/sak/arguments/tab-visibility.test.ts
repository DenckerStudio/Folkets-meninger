import assert from 'node:assert/strict';
import { sakArgumentsHasContent } from '@/lib/sak/arguments/build-arguments';
import type { SakArgumentsBundle } from '@/lib/sak/arguments/types';

const empty: SakArgumentsBundle = { for: [], mot: [], emptyMessage: null };
const withFor: SakArgumentsBundle = {
  for: [
    {
      id: 'a',
      side: 'for',
      text: 'Test',
      source: { kind: 'debatt', label: 'Kilde' },
    },
  ],
  mot: [],
  emptyMessage: null,
};

assert.equal(sakArgumentsHasContent(empty), false);
assert.equal(sakArgumentsHasContent(withFor), true);

console.log('lib/sak/arguments/tab-visibility.test.ts: ok');