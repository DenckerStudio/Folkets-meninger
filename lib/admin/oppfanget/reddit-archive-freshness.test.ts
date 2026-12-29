import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const service = readFileSync(join(import.meta.dirname, 'service.ts'), 'utf8');

assert.match(service, /redditArchiveLimited/);
assert.match(service, /redditTotalInDb/);
assert.match(service, /showRedditArchiveList && redditTotalInDb > redditRows\.length/);

console.log('lib/admin/oppfanget/reddit-archive-freshness.test.ts: ok');