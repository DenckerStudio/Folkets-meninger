import assert from 'node:assert/strict';
import { ADMIN_URL, PUBLIC_APP_URL, routes } from '@/lib/routes';
import {
  publicAppPathHref,
  publicAppSakHref,
  resolvePublicSiteHref,
  shouldLinkToPublicApp,
} from '@/lib/admin/public-app-link-urls';

assert.equal(PUBLIC_APP_URL, 'https://www.folkets-meninger.no');

const sakPath = routes.sak('200350');
assert.equal(publicAppSakHref('200350'), `${PUBLIC_APP_URL}${sakPath}`);
assert.match(publicAppSakHref('200350'), /^https:\/\/www\.folkets-meninger\.no\/dashboard\/sak\/200350$/);
assert.doesNotMatch(publicAppSakHref('200350'), new RegExp(ADMIN_URL.replace(/\./g, '\\.')));

assert.equal(shouldLinkToPublicApp(sakPath), true);
assert.equal(shouldLinkToPublicApp(routes.blogg), true);
assert.equal(shouldLinkToPublicApp(routes.admin), false);
assert.equal(shouldLinkToPublicApp(routes.adminSakPoll('1')), false);
assert.equal(shouldLinkToPublicApp('/auth/login'), false);

assert.equal(resolvePublicSiteHref(sakPath, { usePublicApp: false }), sakPath);
assert.equal(resolvePublicSiteHref(sakPath, { usePublicApp: true }), publicAppSakHref('200350'));
assert.equal(publicAppPathHref(routes.avstemninger), `${PUBLIC_APP_URL}${routes.avstemninger}`);

console.log('lib/admin/public-app-links.test.ts ok');