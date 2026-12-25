import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const draftsRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/ord-vs-handling/drafts/route.ts'),
  'utf8',
);
assert.match(draftsRoute, /handleOrdVsHandlingDraftsGet/);
assert.match(draftsRoute, /handleOrdVsHandlingDraftsPost/);

const idRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/ord-vs-handling/drafts/[id]/route.ts'),
  'utf8',
);
assert.match(idRoute, /handleOrdVsHandlingDraftGet/);
assert.match(idRoute, /handleOrdVsHandlingDraftPatch/);

const cmsRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/ord-vs-handling/drafts/[id]/cms/route.ts'),
  'utf8',
);
assert.match(cmsRoute, /handleOrdVsHandlingCmsExportPost/);

const apiSrc = readFileSync(join(process.cwd(), 'lib/admin/ord-vs-handling/api.ts'), 'utf8');
assert.match(apiSrc, /draftOnly: true/);
assert.doesNotMatch(apiSrc, /publish/i);

console.log('lib/admin/ord-vs-handling/api-route.test.ts ok');