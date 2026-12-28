import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const service = readFileSync(join(import.meta.dirname, 'service.ts'), 'utf8');

assert.match(service, /showRedditArchiveList/);
assert.match(service, /countRedditSignalsForAdmin/);
assert.match(service, /filters\.type === 'reddit'/);

console.log('lib/admin/oppfanget/service-reddit-archive.test.ts: ok');