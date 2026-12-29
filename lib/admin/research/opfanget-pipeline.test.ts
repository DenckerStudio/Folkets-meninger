import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const route = readFileSync(
  join(import.meta.dirname, '../../../apps/admin/app/api/admin/oppfanget/route.ts'),
  'utf8',
);
const pipeline = readFileSync(join(import.meta.dirname, 'opfanget-pipeline.ts'), 'utf8');

assert.match(route, /skipFreshnessFilter:\s*filters\.type === 'reddit'/);
assert.match(pipeline, /skipFreshnessFilter/);

console.log('lib/admin/research/opfanget-pipeline.test.ts: ok');