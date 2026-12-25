import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

const page = readFileSync(join(root, 'apps/admin/app/dashboard/admin/oppgaver/page.tsx'), 'utf8');
const adminNav = readFileSync(join(root, 'apps/admin/components/admin-hub-nav.tsx'), 'utf8');
const hubRoutes = readFileSync(join(root, 'lib/admin/hub-routes.ts'), 'utf8');

assert.match(page, /legacyAdminPageRedirect\('\/dashboard\/admin\/oppgaver'/);
assert.match(hubRoutes, /sourcePath: '\/dashboard\/admin\/oppgaver'/);
assert.match(hubRoutes, /destinationPath: adminHubRoutes\.oversikt/);

assert.doesNotMatch(adminNav, /adminHubExternalNavItem/);
assert.doesNotMatch(adminNav, /vikunja/i);
assert.doesNotMatch(adminNav, /oppgaver\.heyklever\.app/i);

console.log('admin/oppgaver-page.test.ts: ok');