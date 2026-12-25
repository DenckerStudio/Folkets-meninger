import assert from 'node:assert/strict';
import { resolveAdminHeaderTitle } from '@/lib/admin/nav';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

assert.equal(resolveAdminHeaderTitle(routes.admin), 'Oversikt');
assert.equal(resolveAdminHeaderTitle(godkjenningHref()), 'Til godkjenning');
assert.equal(
  resolveAdminHeaderTitle(adminHubRoutes.innhold.terskelKandidater),
  'Terskelkandidater',
);

console.log('nav-header-title.test.ts: ok');