import assert from 'node:assert/strict';
import { resolveAdminHeaderTitle, splitAdminNavHref } from '@/lib/admin/nav';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

assert.equal(resolveAdminHeaderTitle(routes.admin), 'Oversikt');
assert.equal(resolveAdminHeaderTitle(godkjenningHref()), 'Utkastkø');
for (const search of ['', '?fane=godkjenning&type=vurdering', '?fane=blogg', '?fane=nyhetsbrev']) {
  assert.equal(resolveAdminHeaderTitle(adminHubRoutes.innhold.publiseringsstudio, search), 'Publiseringsstudio');
}
const terskel = splitAdminNavHref(adminHubRoutes.innhold.terskelKandidater);
const terskelSearch = terskel.query.toString();
assert.equal(
  resolveAdminHeaderTitle(terskel.path, terskelSearch ? `?${terskelSearch}` : ''),
  'Sak-avstemninger',
);

console.log('nav-header-title.test.ts: ok');