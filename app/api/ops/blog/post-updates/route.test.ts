import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyOpsSecret } from '@/lib/ops-auth';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/blog/post-updates/route.ts'),
  'utf8',
);

assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /applyBlogPostUpdateFromOps/);
assert.match(routeSrc, /parseCreateBlogPostUpdateBody/);

const prev = process.env.CRON_SECRET;
process.env.CRON_SECRET = 'post-update-route-test';
const unauthorized = verifyOpsSecret(new Request('http://localhost'));
assert.equal(unauthorized.ok, false);
const authorized = verifyOpsSecret(
  new Request('http://localhost', { headers: { 'x-cron-secret': 'post-update-route-test' } }),
);
assert.equal(authorized.ok, true);
if (prev === undefined) delete process.env.CRON_SECRET;
else process.env.CRON_SECRET = prev;

console.log('app/api/ops/blog/post-updates/route.test.ts ok');