import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../apps/admin');
const pollRoute = fs.readFileSync(
  path.join(root, 'app/api/admin/hurtigspor/cron/poll/route.ts'),
  'utf8',
);
assert.match(pollRoute, /handleHurtigsporCronPollPost/);
assert.match(
  fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../middleware-public-paths.ts'),
    'utf8',
  ),
  /hurtigspor\/cron\/poll/,
);

console.log('lib/admin/hurtigspor/api-route.test.ts: ok');