import assert from 'node:assert/strict';
import { landingMenuLinks } from '@/lib/landing-menu-links';
import { routes } from '@/lib/routes';

const loggedOut = landingMenuLinks(false);
assert.deepEqual(
  loggedOut.map((link) => link.label),
  ['Avstemninger', 'Blogg', 'Om oss', 'Utforsk', 'Logg inn'],
);
assert.equal(loggedOut[0]?.href, routes.avstemninger);
assert.equal(loggedOut[1]?.href, routes.blogg);
assert.equal(loggedOut[2]?.href, routes.omOss);
assert.equal(loggedOut[3]?.href, routes.utforsk);
assert.equal(loggedOut[4]?.href, routes.login);

const loggedIn = landingMenuLinks(true);
assert.deepEqual(
  loggedIn.map((link) => link.label),
  ['Avstemninger', 'Blogg', 'Om oss', 'Utforsk', 'Dashboard'],
);
assert.equal(loggedIn[4]?.href, routes.dashboard);

for (const links of [loggedOut, loggedIn]) {
  const keys = links.map((link) => link.key);
  assert.equal(new Set(keys).size, keys.length, 'all keys must be unique');
}

console.log('lib/landing-menu-links.test.ts ok');