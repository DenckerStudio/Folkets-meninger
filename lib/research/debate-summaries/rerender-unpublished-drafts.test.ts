import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const rerenderSrc = readFileSync(
  join(process.cwd(), 'lib/research/debate-summaries/rerender-unpublished-drafts.ts'),
  'utf8',
);
assert.match(rerenderSrc, /published === false/);
assert.match(rerenderSrc, /review_status !== 'discarded'/);
assert.match(rerenderSrc, /dryRun !== false/);
assert.match(rerenderSrc, /buildDebateDraftRerenderPatch/);
assert.doesNotMatch(rerenderSrc, /case 'folkets_mening_for':[\s\S]*case 'folkets_mening':/);

const routeSrc = readFileSync(
  join(
    process.cwd(),
    'apps/admin/app/api/admin/research/debate-summary-drafts/rerender/route.ts',
  ),
  'utf8',
);
assert.match(routeSrc, /requireAdmin/);
assert.match(routeSrc, /dry_run !== false/);

console.log('lib/research/debate-summaries/rerender-unpublished-drafts.test.ts ok');