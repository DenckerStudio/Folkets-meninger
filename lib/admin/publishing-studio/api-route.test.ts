import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const someRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/publishing-studio/some-drafts/route.ts'),
  'utf8',
);
assert.match(someRoute, /handleSomeDraftsGet/);
assert.match(someRoute, /handleSomeDraftsPost/);

const nlRoute = readFileSync(
  join(
    process.cwd(),
    'apps/admin/app/api/admin/publishing-studio/newsletter-drafts/[id]/route.ts',
  ),
  'utf8',
);
assert.match(nlRoute, /handleNewsletterDraftPatch/);

const apiSrc = readFileSync(
  join(process.cwd(), 'lib/admin/publishing-studio/api.ts'),
  'utf8',
);
assert.match(apiSrc, /requireAdmin/);
assert.match(apiSrc, /Kunne ikke lagre/);
assert.match(apiSrc, /handleSomeMotorGeneratePost/);

const motorRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/publishing-studio/some-motor/generate/route.ts'),
  'utf8',
);
assert.match(motorRoute, /x-cron-secret/);

console.log('lib/admin/publishing-studio/api-route.test.ts: ok');