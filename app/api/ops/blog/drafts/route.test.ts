import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routeSrc = readFileSync(join(process.cwd(), 'app/api/ops/blog/drafts/route.ts'), 'utf8');

assert.match(routeSrc, /parseCreateBlogDraftBody/);
assert.match(routeSrc, /createBlogDraft/);

const payloadSrc = readFileSync(join(process.cwd(), 'lib/blog/ops-payload.ts'), 'utf8');
assert.match(payloadSrc, /parseValidatedEditorialBlogDraftSources/);
assert.match(payloadSrc, /sources,/);

console.log('app/api/ops/blog/drafts/route.test.ts ok');