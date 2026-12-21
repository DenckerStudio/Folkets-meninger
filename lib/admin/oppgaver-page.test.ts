import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

const page = readFileSync(join(root, 'apps/admin/app/dashboard/admin/oppgaver/page.tsx'), 'utf8');
const sidebar = readFileSync(join(root, 'components/admin/admin-hub-sidebar.tsx'), 'utf8');
const hubRoutes = readFileSync(join(root, 'lib/admin/hub-routes.ts'), 'utf8');

assert.match(page, /legacyAdminPageRedirect\('\/dashboard\/admin\/oppgaver'/);
assert.match(hubRoutes, /sourcePath: '\/dashboard\/admin\/oppgaver'/);
assert.match(hubRoutes, /destinationPath: adminHubRoutes\.oversikt/);

assert.doesNotMatch(sidebar, /adminHubExternalNavItem/);
assert.doesNotMatch(sidebar, /vikunja/i);
assert.doesNotMatch(sidebar, /oppgaver\.heyklever\.app/i);

console.log('admin/oppgaver-page.test.ts: ok');