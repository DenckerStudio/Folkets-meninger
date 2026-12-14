import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sidebar = readFileSync(join(process.cwd(), 'components/admin/admin-hub-sidebar.tsx'), 'utf8');

assert.match(sidebar, /function externalAriaLabel\(/);
assert.match(sidebar, /aria-label=\{externalAriaLabel\(adminHubExternalNavItem\)\}/);
assert.match(sidebar, /ADMIN_OPPGAVER_VIKUNJA_URL|adminHubExternalNavItem\.href/);

console.log('admin/admin-shell-external-links.test.ts: ok');