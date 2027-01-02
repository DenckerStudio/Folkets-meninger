import assert from 'node:assert/strict';
import {
  applyAiRelevanceBatchOutcome,
  fallbackArgumentProposition,
  mergeAiRelevanceBatchFromModelIds,
  propositionAnchoredInSearch,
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
  assert.match(prop, /for eller mot/i);
  assert.ok(prop.endsWith('?'));

  assert.match(fallbackArgumentProposition('bompenger'), /for eller mot bompenger/i);

  assert.ok(
    propositionAnchoredInSearch(
      'Bør bompenger på riksvei økes?',
      'bompenger på riksvei',
    ),
  );
  assert.ok(
    propositionAnchoredInSearch(
      'Bør Tesla FSD godkjennes i Norge?',
      'Tesla FSD godkjenning i Norge',
    ),
  );
  assert.equal(
    propositionAnchoredInSearch(
      'Bør selvkjørende biler tillates i EU uten felles ansvar for ulykker?',
      'Selvkjørende biler i EU',
    ),
    false,
  );
  assert.ok(
    propositionAnchoredInSearch(
      'Bør det innføres et forbud mot reklame for fossil energi?',
      'fossilreklame',
    ),
  );

  const relevanceBatch = ['det:1', 'det:2', 'relax:3', 'relax:4'];
  const strict = new Set(['det:1', 'det:2']);
  const failedOnlyStrict = applyAiRelevanceBatchOutcome({
    batchIds: relevanceBatch,
    strictDeterministicIds: strict,
    outcome: { kind: 'keep_batch' },
  });
  assert.deepEqual(failedOnlyStrict.sort(), relevanceBatch.sort());

  const selectedKeepsStrict = applyAiRelevanceBatchOutcome({
    batchIds: relevanceBatch,
    strictDeterministicIds: strict,
    outcome: { kind: 'selected', relevantIds: new Set(['relax:3']) },
  });
  assert.ok(selectedKeepsStrict.includes('det:1'));
  assert.ok(selectedKeepsStrict.includes('det:2'));
  assert.ok(selectedKeepsStrict.includes('relax:3'));
  assert.equal(selectedKeepsStrict.includes('det:2'), true);
  assert.equal(selectedKeepsStrict.includes('relax:4'), false);

  console.log('lib/admin/research/sakssok/local-ai.relevance.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});