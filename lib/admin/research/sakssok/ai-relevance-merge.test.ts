import assert from 'node:assert/strict';
import { mergeAiRelevanceBatchIds } from '@/lib/admin/research/sakssok/ai-relevance-merge';

const ids = ['a', 'b', 'c'];
const good = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['b', 'c'] });
assert.ok(good instanceof Set);
assert.equal(good.size, 2);

const invalid = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['x', 'y'] });
assert.equal(invalid, 'invalid_only');

const emptyChoice = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: [] });
assert.ok(emptyChoice instanceof Set);
assert.equal(emptyChoice.size, 0);

console.log('lib/admin/research/sakssok/ai-relevance-merge.test.ts: ok');