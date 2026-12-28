import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/blog/published-posts/route.ts'),
  'utf8',
);

assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /listPublishedBlogPostsForOps/);

console.log('app/api/ops/blog/published-posts/route.test.ts ok');