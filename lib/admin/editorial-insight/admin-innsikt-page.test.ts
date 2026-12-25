import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pageSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/innsikt/page.tsx'),
  'utf8',
);

assert.match(pageSrc, /Hva lurer folk på\?/);
assert.match(pageSrc, /EditorialInsightClient/);
assert.match(pageSrc, /adminHubRoutes\.innsikt/);

console.log('lib/admin/editorial-insight/admin-innsikt-page.test.ts: ok');