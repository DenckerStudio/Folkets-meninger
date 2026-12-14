import assert from 'node:assert/strict';
import {
  BLOG_ARGUMENT_MAP_MAX_PER_SIDE,
  normalizeBlogArgumentMapSnapshot,
  parseBlogArgumentMapInput,
  sortBlogArgumentMapRows,
} from '@/lib/blog/argument-map';

const valid = {
  theme: 'Strømpriser',
  week_start: '2026-12-08',
  arguments_for: [
    { argument: 'Lavere pris', count: 12, delta: 3 },
    { argument: 'Mer fornybar', count: 20, delta: 5 },
  ],
  arguments_against: [{ argument: 'Høyere skatt', count: 4, delta: -1 }],
  source_counts: { horingssvar: 2, stortinget: 5, rss: 1, kommentarer: 3 },
  generated_at: '2026-12-14T10:00:00.000Z',
};

const ok = parseBlogArgumentMapInput(valid);
assert.equal(ok.ok, true);
if (ok.ok) {
  const normalized = normalizeBlogArgumentMapSnapshot(ok.snapshot);
  assert.deepEqual(
    normalized.arguments_for.map((row) => row.argument),
    ['Mer fornybar', 'Lavere pris'],
  );
}

const extraKey = parseBlogArgumentMapInput({ ...valid, extra: true });
assert.equal(extraKey.ok, false);

const badSourceKey = parseBlogArgumentMapInput({
  ...valid,
  source_counts: { ...valid.source_counts, ukjent: 1 },
});
assert.equal(badSourceKey.ok, false);

const tooMany = parseBlogArgumentMapInput({
  ...valid,
  arguments_for: Array.from({ length: 9 }, (_, index) => ({
    argument: `Argument ${index}`,
    count: index,
    delta: 0,
  })),
});
assert.equal(tooMany.ok, false);

const sorted = sortBlogArgumentMapRows([
  { argument: 'B', count: 2, delta: 0 },
  { argument: 'A', count: 5, delta: 1 },
  { argument: 'C', count: 5, delta: -1 },
]);
assert.equal(sorted.length, 3);
assert.equal(sorted[0]?.argument, 'A');
assert.ok(sorted.length <= BLOG_ARGUMENT_MAP_MAX_PER_SIDE);

console.log('lib/blog/argument-map.test.ts ok');