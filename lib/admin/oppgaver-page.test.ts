import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_LEGACY_PATH_REDIRECTS } from '@/lib/admin/hub-routes';

const row = ADMIN_LEGACY_PATH_REDIRECTS.find(
  (entry) => entry.sourcePath === '/dashboard/admin/oppgaver',
);
assert.ok(row, 'oppgaver skal ha fast videresending i tabellen');

const middleware = readFileSync(
  join(process.cwd(), 'apps/admin/middleware.ts'),
  'utf8',
);
assert.match(middleware, /resolveAdminLegacyRedirect/);

console.log('lib/admin/oppgaver-page.test.ts: ok');