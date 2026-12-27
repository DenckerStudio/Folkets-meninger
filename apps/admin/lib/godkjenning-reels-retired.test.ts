import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GODKJENNING_QUEUE_FILTER_OPTIONS } from '../../../lib/admin/godkjenning/inbox-mapping';
import { parseGodkjenningType } from '../../../lib/admin/hub-routes';

const adminRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

assert.ok(
  !GODKJENNING_QUEUE_FILTER_OPTIONS.some((row) => row.value === 'systemutkast'),
  'systemutkast skal ikke vises i utkastkø-filter',
);

assert.equal(parseGodkjenningType('systemutkast'), 'alle');

const godkjenningClient = readFileSync(
  join(adminRoot, 'app/dashboard/admin/godkjenning/admin-godkjenning-client.tsx'),
  'utf8',
);
assert.doesNotMatch(godkjenningClient, /ReelDraftReview/);

console.log('apps/admin/lib/godkjenning-reels-retired.test.ts: ok');