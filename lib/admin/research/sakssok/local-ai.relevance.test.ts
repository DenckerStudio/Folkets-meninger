import assert from 'node:assert/strict';
import {
  fallbackArgumentProposition,
  mergeAiRelevanceBatchFromModelIds,
} from '@/lib/admin/research/sakssok/local-ai';

async function run() {
  const batch = ['fag:https://a.no/1', 'st:q1', 'st:q2'];
  const nums = await mergeAiRelevanceBatchFromModelIds({
    batchIds: batch,
    modelIds: ['1', '2'],
  });
  assert.equal(nums.kind, 'selected');
  if (nums.kind === 'selected') {
    assert.ok(nums.relevantIds.has('fag:https://a.no/1'));
    assert.ok(nums.relevantIds.has('st:q1'));
  }

  const mixed = await mergeAiRelevanceBatchFromModelIds({
    batchIds: batch,
    modelIds: ['2', 'fag:trunc'],
  });
  assert.equal(mixed.kind, 'keep_batch');

  const prop = fallbackArgumentProposition('Bompenger på riksvei');
  assert.match(prop, /bompenger/i);
  assert.ok(prop.endsWith('?'));

  console.log('lib/admin/research/sakssok/local-ai.relevance.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});