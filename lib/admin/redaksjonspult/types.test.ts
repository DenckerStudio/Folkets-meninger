import assert from 'node:assert/strict';
import {
  editorialQueueItemKey,
  parseEditorialQueueItemKey,
} from '@/lib/admin/redaksjonspult/types';

assert.equal(editorialQueueItemKey('blogginnlegg', 'abc'), 'blogginnlegg:abc');
assert.equal(parseEditorialQueueItemKey('blogginnlegg:abc')?.contentId, 'abc');
assert.equal(parseEditorialQueueItemKey('ugyldig'), null);
assert.equal(parseEditorialQueueItemKey('blogginnlegg:'), null);

console.log('lib/admin/redaksjonspult/types.test.ts ok');