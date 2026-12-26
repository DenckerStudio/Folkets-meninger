import assert from 'node:assert/strict';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';

assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/publishing-studio/some-motor/generate'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/publishing-studio/some-motor/generate/extra'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/ord-vs-handling/ingest'), true);

console.log('lib/admin/middleware-public-paths.test.ts: ok');