import assert from 'node:assert/strict';
import { nyhetsbrevItemsMissingRequiredLinks } from '@/lib/admin/nyhetsbrev/draft-validation';

const missing = nyhetsbrevItemsMissingRequiredLinks([
  {
    id: 'blog:1',
    kind: 'blog',
    blockId: 'blogg',
    title: 'A',
    url: '',
  },
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall',
    url: '',
  },
]);
assert.deepEqual(missing, ['blog:1']);

console.log('lib/admin/nyhetsbrev/draft-validation.test.ts: ok');