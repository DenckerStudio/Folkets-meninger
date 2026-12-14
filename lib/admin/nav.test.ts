import assert from 'node:assert/strict';
import {
  ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  ADMIN_OPPGAVER_VIKUNJA_URL,
  adminHubSections,
  adminNavIsActive,
  adminNavItems,
} from '@/lib/admin/nav';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

const flatIds = adminNavItems.map((item) => item.id);
assert.ok(flatIds.includes('godkjenning'));
assert.ok(flatIds.includes('innspill'));
assert.ok(flatIds.includes('sak-avstemning'));
assert.ok(flatIds.includes('appens-fremtid'));

const innspill = adminNavItems.find((item) => item.id === 'innspill');
assert.ok(innspill);
assert.equal(innspill.href, routes.adminInnspill);
assert.equal(innspill.badgeCountKey, 'site_feedback_ny');

const blogg = adminNavItems.find((item) => item.id === 'blogg');
assert.ok(blogg);
assert.equal(blogg.title, 'Blogg');
assert.equal(blogg.href, routes.adminBlogg);

const vurder = adminNavItems.find((item) => item.id === 'godkjenning');
assert.ok(vurder);
assert.equal(vurder.href, routes.adminGodkjenning);

const oppgaverSection = adminHubSections.find((s) => s.id === 'data');
assert.ok(oppgaverSection);

assert.equal(adminNavIsActive(adminHubRoutes.data.appensFremtid, routes.adminForslag), true);
assert.equal(adminNavIsActive(routes.admin, routes.admin), true);

assert.equal(ADMIN_OPPGAVER_VIKUNJA_URL, 'https://oppgaver.heyklever.app');
assert.equal(ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL, 'Oppgaver i Vikunja (åpnes i ny fane)');

console.log('admin/nav.test.ts: ok');