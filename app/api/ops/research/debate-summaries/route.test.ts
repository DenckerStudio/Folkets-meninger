import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const route = readFileSync(
  join(process.cwd(), 'app/api/ops/research/debate-summaries/route.ts'),
  'utf-8',
);

assert.match(route, /verifyOpsSecret/);
assert.match(route, /parseUpsertDebateSummaryBody/);
assert.match(route, /processDebateSummaryUpsert/);
assert.match(route, /status: 422/);

console.log('app/api/ops/research/debate-summaries/route.test.ts ok');