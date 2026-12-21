import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sidebar = readFileSync(join(process.cwd(), 'components/admin/admin-hub-sidebar.tsx'), 'utf8');
const adminNav = readFileSync(join(process.cwd(), 'apps/admin/components/admin-hub-nav.tsx'), 'utf8');
const navModule = readFileSync(join(process.cwd(), 'lib/admin/nav.ts'), 'utf8');

assert.doesNotMatch(sidebar, /adminHubExternalNavItem/);
assert.doesNotMatch(adminNav, /adminHubExternalNavItem/);
assert.doesNotMatch(navModule, /vikunja/i);
assert.doesNotMatch(navModule, /oppgaver\.heyklever\.app/i);
assert.doesNotMatch(navModule, /adminHubExternalNavItem/);
assert.match(adminNav, /Åpne i Payload CMS/);
assert.match(adminNav, /cmsLink/);

console.log('admin/admin-shell-external-links.test.ts: ok');