import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  ADMIN_OPPGAVER_VIKUNJA_URL,
} from '@/lib/admin/nav';

const root = process.cwd();

const page = readFileSync(join(root, 'apps/admin/app/dashboard/admin/oppgaver/page.tsx'), 'utf8');
const sidebar = readFileSync(join(root, 'components/admin/admin-hub-sidebar.tsx'), 'utf8');

assert.match(page, /legacyAdminPageRedirect\('\/dashboard\/admin\/oppgaver'/);

assert.match(sidebar, /ADMIN_OPPGAVER_VIKUNJA_URL|adminHubExternalNavItem\.href/);
assert.equal(ADMIN_OPPGAVER_VIKUNJA_URL, 'https://oppgaver.heyklever.app');
assert.match(sidebar, /rel="noopener noreferrer"/);
assert.match(sidebar, /target="_blank"/);
assert.match(sidebar, /aria-label=\{externalAriaLabel\(adminHubExternalNavItem\)\}/);
assert.match(sidebar, /ExternalLink[^>]*aria-hidden/);

console.log('admin/oppgaver-page.test.ts: ok');