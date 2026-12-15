import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');

const layout = readFileSync(
  join(root, 'apps/admin/app/dashboard/admin/layout.tsx'),
  'utf8',
);
assert.match(layout, /AdminAppShell/);

const appSidebar = readFileSync(join(root, 'components/app-sidebar.tsx'), 'utf8');
assert.match(appSidebar, /collapsible="icon"/);
assert.match(appSidebar, /AdminHubNav/);

const shell = readFileSync(join(root, 'components/admin-app-shell.tsx'), 'utf8');
assert.match(shell, /SiteHeader/);
assert.match(shell, /SidebarProvider/);

console.log('apps/admin/lib/admin-shell-block.test.ts: ok (shadcn sidebar-07 + dashboard-01 skall)');