import assert from 'node:assert/strict';
import { routes } from '@/lib/routes';
import {
  FORCE_LIGHT_EXACT_PATHS,
  FORCE_LIGHT_PREFIXES,
  isLandingPath,
} from '@/lib/preferences/landing-theme';

const expectedExact = [
  '/',
  '/innspill',
  '/om-oss',
  '/faq',
  '/apne-data',
  '/personvern',
  '/vilkar',
  '/stemme-plus',
  '/blogg',
];

assert.deepEqual([...FORCE_LIGHT_EXACT_PATHS], expectedExact);

for (const path of expectedExact) {
  assert.equal(isLandingPath(path), true, `expected light path: ${path}`);
}

for (const prefix of FORCE_LIGHT_PREFIXES) {
  assert.equal(isLandingPath(`${prefix}eksempel`), true, `expected light prefix: ${prefix}`);
}

assert.equal(isLandingPath(routes.omAi), true);
assert.equal(isLandingPath(routes.omMetode), true);
assert.equal(isLandingPath('/dashboard'), false);
assert.equal(isLandingPath(routes.stemmePlus), true);

console.log('preferences/landing-theme.test.ts: ok');