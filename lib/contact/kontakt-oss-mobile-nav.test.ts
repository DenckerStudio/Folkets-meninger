import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), 'utf8');
}

const publicNav = read('components/site/app-public-mobile-nav.tsx');
assert.match(publicNav, /KontaktOssSidebarButton/);
assert.match(publicNav, /variant="drawer"/);
assert.match(publicNav, /onNavigate=\{close\}/);

const landingMenu = read('components/landing-mobile-menu.tsx');
assert.match(landingMenu, /KontaktOssSidebarButton/);
assert.match(landingMenu, /variant="landing"/);

const appShell = read('components/app-shell.tsx');
assert.match(appShell, /KontaktOssProvider/);

const sidebarButton = read('components/contact/kontakt-oss-sidebar-button.tsx');
assert.match(sidebarButton, /onNavigate\?\./);

const dashboardSidebar = read('components/dashboard/dashboard-sidebar.tsx');
assert.match(dashboardSidebar, /onNavigate=\{onNavigate\}/);

console.log('contact/kontakt-oss-mobile-nav.test.ts: ok');