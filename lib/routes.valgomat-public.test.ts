import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isPublicDashboardValgomatPath,
  isPublicLandingHeaderPath,
  routes,
} from '@/lib/routes';

assert.equal(isPublicDashboardValgomatPath(routes.valgomat), true);
assert.equal(isPublicDashboardValgomatPath(routes.minSide), false);

assert.equal(isPublicLandingHeaderPath(routes.denneUka), true);
assert.equal(isPublicLandingHeaderPath(routes.detteSnakkesDetOm), true);
assert.equal(isPublicLandingHeaderPath(routes.home), true);

const middleware = readFileSync(join(process.cwd(), 'middleware.ts'), 'utf8');
assert.match(middleware, /isPublicDashboardValgomatPath/);

const nav = readFileSync(join(process.cwd(), 'lib/site-nav-links.ts'), 'utf8');
const valgomatBlock = nav.slice(nav.indexOf("title: 'Valgomat'"));
assert.doesNotMatch(valgomatBlock.slice(0, 200), /loginRequired:\s*true/);

const nextConfig = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
assert.match(nextConfig, /\/valgomat.*\/dashboard\/valgomat/);

console.log('lib/routes.valgomat-public.test.ts ok');