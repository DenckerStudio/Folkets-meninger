import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  dashboardIndexRedirect,
  isPublicDashboardInnsiktPath,
  isPublicDashboardSporsmalPath,
  isPublicDashboardPartikartetPath,
  isPublicDashboardSammenlignPath,
  isPublicDashboardValgomatPath,
  routes,
} from '../routes';

assert.equal(dashboardIndexRedirect(routes.dashboard), routes.saker);
assert.equal(dashboardIndexRedirect(routes.saker), null);
assert.equal(dashboardIndexRedirect(routes.minSide), null);
assert.equal(dashboardIndexRedirect(routes.innsikt), null);
assert.equal(dashboardIndexRedirect(`${routes.dashboard}/`), null);
assert.equal(isPublicDashboardSporsmalPath(routes.sporsmal), true);
assert.equal(isPublicDashboardSporsmalPath(routes.sporsmalDetail('1')), true);

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), 'utf8');
}

assert.equal(isPublicDashboardInnsiktPath(routes.innsikt), true);
assert.equal(isPublicDashboardInnsiktPath(routes.minSide), false);

const middleware = read('middleware.ts');
assert.match(middleware, /isPublicDashboardSporsmalPath/);
const redirectAt = middleware.indexOf('dashboardIndexRedirect(pathname)');
const authAt = middleware.indexOf('resolveMiddlewareUser(request)');
assert.ok(redirectAt >= 0, 'middleware must redirect the dashboard index');
assert.ok(authAt > redirectAt, 'index redirect must run before the auth gate');
assert.match(middleware, /isPublicDashboardInnsiktPath\(pathname\)/);
assert.match(middleware, /isPublicDashboardValgomatPath\(pathname\)/);
assert.match(middleware, /isPublicDashboardSammenlignPath\(pathname\)/);
assert.match(middleware, /isPublicDashboardPartikartetPath\(pathname\)/);
assert.equal(isPublicDashboardValgomatPath(routes.valgomat), true);
assert.equal(isPublicDashboardSammenlignPath(routes.sammenlign), true);
assert.equal(isPublicDashboardPartikartetPath(routes.partikartet), true);

const kalender = read('app/dashboard/kalender/page.tsx');
assert.doesNotMatch(kalender, /x-forwarded-host|x-forwarded-proto/);
assert.doesNotMatch(kalender, /next\/headers/);
assert.match(kalender, /resolveKalenderSiteOrigin\(\)/);

const explore = read('app/dashboard/saker/explore-client.tsx');
assert.doesNotMatch(explore, /ikke representative/);
assert.doesNotMatch(explore, /Åpne for stemmer/);

const header = read('components/ui/header-3.tsx');
assert.match(header, /inDashboard \? null : \(/);
assert.match(header, /Folkets Meninger – til Saker/);
assert.match(header, /Folkets Meninger – til forsiden/);

console.log('dashboard/dashboard-clarity.test.ts: ok');
