import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { adminHubSections } from '@/lib/admin/nav';

const adminRoot = join(__dirname, '..');

const globalsCss = readFileSync(join(adminRoot, 'app/globals.css'), 'utf8');
assert.match(globalsCss, /@source\s+["'][^"']*components/, 'globals.css må @source components for Tailwind i admin-bygget');
assert.match(globalsCss, /\.\.\/\.\.\/\.\.\/components/, 'globals.css må skanne delte repo-komponenter');

const hubNav = readFileSync(join(adminRoot, 'components/admin-hub-nav.tsx'), 'utf8');
const siteHeader = readFileSync(join(adminRoot, 'components/site-header.tsx'), 'utf8');
assert.match(
  siteHeader,
  /SidebarTrigger[\s\S]*hidden[\s\S]*md:inline-flex/,
  'sidebar-trigger skal skjules under md (mobil dock)',
);
const appShell = readFileSync(join(adminRoot, 'components/admin-app-shell.tsx'), 'utf8');
assert.match(appShell, /hidden md:contents/, 'AppSidebar skal ikke rendres under md');

assert.match(hubNav, /adminHubSections\.map/, 'AdminHubNav må mappe hub-seksjoner');
assert.match(hubNav, /\{item\.title\}/, 'AdminHubNav må rendre menytitler');

const activeTitles = adminHubSections.flatMap((section) =>
  section.items.filter((item) => item.status === 'active' && item.href).map((item) => item.title),
);
assert.ok(activeTitles.length >= 5, 'forventet aktive admin-menypunkter i nav-konfig');
assert.ok(activeTitles.includes('Oversikt'), 'nav-konfig mangler Oversikt');

const cssDir = join(adminRoot, '.next/static/css');
if (existsSync(cssDir)) {
  const mainCss = readdirSync(cssDir)
    .map((name) => readFileSync(join(cssDir, name), 'utf8'))
  .find((content) => content.length > 10_000);

  assert.ok(mainCss, 'forventet hoved-CSS etter `npm run build` i apps/admin');
  assert.ok(mainCss.includes('inset-y-0'), 'bygget CSS mangler sidebar desktop-posisjon (inset-y-0)');
  assert.ok(
    mainCss.includes('md:flex') || mainCss.includes('md\\:flex'),
    'bygget CSS mangler md:flex for sidebar-container',
  );
  assert.ok(
    mainCss.includes('bg-sidebar') || mainCss.includes('--sidebar'),
    'bygget CSS mangler sidebar-tokens/utility',
  );
}

console.log('apps/admin/lib/admin-sidebar-prod.test.ts: ok');