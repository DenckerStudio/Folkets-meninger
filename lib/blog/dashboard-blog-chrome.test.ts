import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { isBloggPath, isDashboardChromePath, isDashboardPath, isMarketingPath, isPublicLandingHeaderPath, routes } from '@/lib/routes';
import { isLandingPath, buildForceLightPathCheckJs } from '@/lib/preferences/landing-theme';
import { DASHBOARD_SIDEBAR_INIT_SCRIPT } from '@/lib/dashboard/desktop-sidebar-init-script';
import { blogIndexPath, blogPostPath, blogPostOgImagePath, blogRssPath } from '@/lib/blog/urls';
import { loginWithNext, sanitizePostLoginPath } from '@/lib/safe-redirect';
import { isBloggActive } from '@/lib/site-nav-links';

for (const pathname of ['/blogg', '/blogg/eksempel', '/blogg/tema/tema', '/blogg/side/2', '/blogg/tema/tema/side/2']) {
  assert.equal(isBloggPath(pathname), true);
  assert.equal(isDashboardChromePath(pathname), true);
  assert.equal(isDashboardPath(pathname), false, 'does not expand authenticated dashboard route scope');
  assert.equal(isMarketingPath(pathname), false);
  assert.equal(isPublicLandingHeaderPath(pathname), false);
  assert.equal(isLandingPath(pathname), false);
  assert.equal(runInNewContext(buildForceLightPathCheckJs(), { path: pathname }), false);
  assert.equal(isBloggActive(pathname), true);
  assert.equal(loginWithNext(pathname), `${routes.login}?next=${encodeURIComponent(pathname)}`);
  const dataset: Record<string, string> = {};
  runInNewContext(DASHBOARD_SIDEBAR_INIT_SCRIPT, { window: { location: { pathname }, matchMedia: () => ({ matches: true }) }, document: { documentElement: { dataset } }, localStorage: { getItem: () => 'false' } });
  assert.equal(dataset.dashboardSidebar, 'collapsed');
}
for (const pathname of ['/blogger', '/blogg-e2e', '//blogg', '/om', '/personvern', '/']) {
  assert.equal(isBloggPath(pathname), false);
  assert.equal(isDashboardChromePath(pathname), false);
}
assert.equal(isDashboardPath('/dashboard/min-side'), true);
assert.equal(sanitizePostLoginPath('/blogger'), routes.saker);
assert.equal(sanitizePostLoginPath('//blogg.example.com'), routes.saker);
assert.equal(blogIndexPath(), '/blogg');
assert.equal(blogPostPath('test-slug'), '/blogg/test-slug');
assert.equal(blogPostOgImagePath('test-slug'), '/blogg/test-slug/opengraph-image');
assert.equal(blogRssPath(), '/blogg/rss.xml');
const middleware = readFileSync('middleware.ts', 'utf8');
assert.doesNotMatch(middleware.slice(middleware.indexOf('export const config')), /['"]\/blogg/);
const layout = readFileSync('app/blogg/layout.tsx', 'utf8');
assert.match(layout, /<DashboardShell>/);
assert.doesNotMatch(layout, /resolveMiddlewareUser|redirect\(|cookies\(/);
const index = readFileSync('app/blogg/page.tsx', 'utf8');
assert.match(index, /canonicalPath: '\/blogg'/);
const post = readFileSync('app/blogg/[slug]/page.tsx', 'utf8');
assert.match(post, /canonicalPath: blogPostPath\(post.slug\)/);
assert.match(post, /url=\{canonicalUrl\}/);
console.log('dashboard-blog-chrome.test.ts: ok');
