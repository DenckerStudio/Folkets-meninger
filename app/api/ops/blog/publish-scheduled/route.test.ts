import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/blog/publish-scheduled/route.ts'),
  'utf8',
);

assert.match(routeSrc, /publishScheduledBlogDrafts/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE/);

console.log('app/api/ops/blog/publish-scheduled/route.test.ts: ok');