import assert from 'node:assert/strict';
import {
  PRODUCT_TOUR_STEPS,
  visibleProductTourSteps,
} from './product-tour-config';

assert.equal(PRODUCT_TOUR_STEPS.length, 11);

const withoutPurpose = visibleProductTourSteps([]);
const withVote = visibleProductTourSteps(['vote']);
assert.equal(
  withVote.length,
  withoutPurpose.length,
  'Purpose must not remove steps — only reorder',
);

for (const purpose of ['vote', 'share_opinion', 'follow_stortinget'] as const) {
  const steps = visibleProductTourSteps([purpose]);
  assert.ok(steps.some((s) => s.id === 'meninger'), `meninger visible for ${purpose}`);
  assert.ok(steps.some((s) => s.id === 'politikere'), `politikere visible for ${purpose}`);
  assert.ok(steps.some((s) => s.id === 'avstemninger'), `avstemninger visible for ${purpose}`);
}

const reordered = visibleProductTourSteps(['vote']);
const voteIdx = reordered.findIndex((s) => s.id === 'avstemninger');
const bloggIdx = reordered.findIndex((s) => s.id === 'blogg');
assert.ok(voteIdx >= 0 && bloggIdx >= 0 && voteIdx < bloggIdx, 'purpose reorder puts emphasized steps first');

console.log('product-tour-config.test.ts: ok');