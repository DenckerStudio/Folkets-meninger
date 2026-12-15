import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/wakeup-reports/route.ts'),
  'utf8',
);

assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /parseUpsertWakeupReportBody/);
assert.match(routeSrc, /processWakeupReportUpsert/);
assert.match(routeSrc, /status: 422/);

console.log('app/api/ops/wakeup-reports/route.test.ts ok');