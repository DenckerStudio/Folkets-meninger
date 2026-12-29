import assert from 'node:assert/strict';
import { mergeAiRelevanceBatchIds } from '@/lib/admin/research/sakssok/ai-relevance-merge';

const ids = ['fag:a', 'st:b', 'st:c'];

const good = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['2', '3'] });
assert.equal(good.kind, 'selected');
if (good.kind === 'selected') {
  assert.equal(good.relevantIds.size, 2);
  assert.ok(good.relevantIds.has('st:b'));
  assert.ok(good.relevantIds.has('st:c'));
}

const numeric = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['1', '8'] });
assert.equal(numeric.kind, 'keep_batch');

const mixed = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['1', 'fag:trunc'] });
assert.equal(mixed.kind, 'keep_batch');

const realIds = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['fag:a', 'st:c'] });
assert.equal(realIds.kind, 'selected');

const invalid = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: ['x', 'y'] });
assert.equal(invalid.kind, 'keep_batch');

const emptyChoice = mergeAiRelevanceBatchIds({ batchIds: ids, modelIds: [] });
assert.equal(emptyChoice.kind, 'none');

console.log('lib/admin/research/sakssok/ai-relevance-merge.test.ts: ok');