import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/blog/post-update-service.ts'), 'utf8');

const rejectIdx = src.indexOf('status: 422');
const upsertIdx = src.indexOf('cmsBlogOpsUpsertPostUpdate');
assert.ok(rejectIdx >= 0, 'forventer 422 ved mismatch');
assert.ok(upsertIdx >= 0, 'forventer CMS-upsert');
assert.ok(rejectIdx < upsertIdx, 'mismatch skal avvises før CMS-skriving');

console.log('post-update-service.test.ts: ok');