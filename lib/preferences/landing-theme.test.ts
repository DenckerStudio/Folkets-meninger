import assert from 'node:assert/strict';
import { routes } from '@/lib/routes';
import {
  FORCE_LIGHT_EXACT_PATHS,
  FORCE_LIGHT_PREFIXES,
  isLandingPath,
} from '@/lib/preferences/landing-theme';

const expectedExact = ['/innspill', '/stemme-plus'];

assert.deepEqual([...FORCE_LIGHT_EXACT_PATHS], expectedExact);

for (const path of expectedExact) {
  assert.equal(isLandingPath(path), true, `expected light path: ${path}`);
}

for (const prefix of FORCE_LIGHT_PREFIXES) {
  assert.equal(isLandingPath(`${prefix}eksempel`), true, `expected light prefix: ${prefix}`);
}

assert.deepEqual([...FORCE_LIGHT_PREFIXES], []);
assert.equal(isLandingPath(routes.home), false);
assert.equal(isLandingPath(routes.blogg), false);
assert.equal(isLandingPath('/blogg/eksempel'), false);
assert.equal(isLandingPath(routes.omOss), false);
assert.equal(isLandingPath(routes.faq), false);
assert.equal(isLandingPath(routes.personvern), false);
assert.equal(isLandingPath(routes.vilkar), false);
assert.equal(isLandingPath(routes.apneData), false);
assert.equal(isLandingPath(routes.omAi), false);
assert.equal(isLandingPath(routes.omMetode), false);
assert.equal(isLandingPath('/dashboard'), false);
assert.equal(isLandingPath(routes.stemmePlus), true);

console.log('preferences/landing-theme.test.ts: ok');