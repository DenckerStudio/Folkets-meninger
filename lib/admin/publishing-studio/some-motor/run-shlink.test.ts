import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

const runSrc = readFileSync(
  join(repoRoot, 'lib/admin/publishing-studio/some-motor/run.ts'),
  'utf8',
);
assert.doesNotMatch(runSrc, /createShlinkShortUrlSequential/);

const apiSrc = readFileSync(join(repoRoot, 'lib/admin/publishing-studio/api.ts'), 'utf8');
assert.match(apiSrc, /handleSomeDraftPostizPlanPost/);
assert.match(apiSrc, /createShlinkShortUrlSequential/);

console.log('lib/admin/publishing-studio/some-motor/run-shlink.test.ts: ok');