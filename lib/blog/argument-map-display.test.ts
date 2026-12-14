import assert from 'node:assert/strict';
import { blogArgumentBarPercent, blogArgumentDeltaVisual } from '@/lib/blog/argument-map-display';
import { sortBlogArgumentMapRows } from '@/lib/blog/argument-map';

const rows = sortBlogArgumentMapRows([
  { argument: 'Sak A', count: 3, delta: 3 },
  { argument: 'Sak B', count: 10, delta: 2 },
  { argument: 'Sak C', count: 10, delta: -4 },
]);
assert.equal(rows[0]?.argument, 'Sak B');
assert.deepEqual(blogArgumentDeltaVisual({ argument: 'x', count: 5, delta: 5 }), { kind: 'new' });
assert.deepEqual(blogArgumentDeltaVisual({ argument: 'x', count: 5, delta: 2 }), {
  kind: 'up',
  value: 2,
});
assert.deepEqual(blogArgumentDeltaVisual({ argument: 'x', count: 5, delta: -1 }), {
  kind: 'down',
  value: 1,
});
assert.equal(blogArgumentBarPercent(5, 10), 50);

console.log('lib/blog/argument-map-display.test.ts ok');