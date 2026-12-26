import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/ord-vs-handling/ingest/route.ts'),
  'utf8',
);

assert.match(routeSrc, /handleOrdVsHandlingIngestPost/);
assert.match(routeSrc, /verifyOpsSecret/);

assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/ord-vs-handling/ingest'), true);

const middlewareSrc = readFileSync(join(process.cwd(), 'apps/admin/middleware.ts'), 'utf8');
assert.match(middlewareSrc, /isFmAdminMiddlewarePublicPath/);

console.log('app/api/ops/ord-vs-handling/ingest/route.test.ts: ok');