import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/stortinget-sporsmal/sync-service.ts'), 'utf8');
const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/stortinget/sporsmal-sync/route.ts'),
  'utf8',
);

assert.match(src, /onConflict: 'id'/);
assert.match(src, /stortinget_sporsmal/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /upsertStortingetSporsmalBatch/);
assert.match(routeSrc, /ok: true/);

console.log('lib/stortinget-sporsmal/sync-service.test.ts ok');