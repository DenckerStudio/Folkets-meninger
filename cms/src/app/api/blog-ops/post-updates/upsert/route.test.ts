import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(
  join(process.cwd(), 'cms/src/app/api/blog-ops/post-updates/upsert/route.ts'),
  'utf8',
);

assert.ok(src.includes("code === '23505'"), 'forventer håndtering av Postgres 23505');
assert.ok(!src.includes('updatedAtDisplay'), 'skal ikke oppdatere posts.updatedAtDisplay');

console.log('cms upsert route.test.ts: ok');