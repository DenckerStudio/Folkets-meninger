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

const ingestRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/ord-vs-handling/ingest/route.ts'),
  'utf8',
);
assert.match(ingestRoute, /handleOrdVsHandlingIngestPost/);

const approveRoute = readFileSync(
  join(
    process.cwd(),
    'apps/admin/app/api/admin/ord-vs-handling/drafts/[id]/approve/route.ts',
  ),
  'utf8',
);
assert.match(approveRoute, /handleOrdVsHandlingDraftApprovePost/);

const rejectRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/ord-vs-handling/drafts/[id]/reject/route.ts'),
  'utf8',
);
assert.match(rejectRoute, /handleOrdVsHandlingDraftRejectPost/);

const apiSrc = readFileSync(join(process.cwd(), 'lib/admin/ord-vs-handling/api.ts'), 'utf8');
assert.match(apiSrc, /draftOnly: true/);
assert.match(apiSrc, /verifyOrdVsHandlingIngestAuth/);
assert.doesNotMatch(apiSrc, /_status:\s*['"]published['"]/i);

console.log('lib/admin/ord-vs-handling/api-route.test.ts ok');