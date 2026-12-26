import assert from 'node:assert/strict';
import { adminHubSections, adminNavIsActive, adminNavItems } from '@/lib/admin/nav';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

const flatIds = adminNavItems.map((item) => item.id);
assert.ok(flatIds.includes('godkjenning'));
assert.ok(!flatIds.includes('redaksjonspult'));
assert.ok(flatIds.includes('innspill'));
assert.ok(flatIds.includes('kontaktmeldinger'));
assert.ok(flatIds.includes('begrepsliste'));
assert.ok(flatIds.includes('sak-avstemning'));
assert.ok(flatIds.includes('publiseringsstudio'));
assert.ok(flatIds.includes('ord-vs-handling'));
assert.ok(flatIds.includes('appens-fremtid'));
assert.ok(flatIds.includes('redaksjonell-kalender'));
assert.ok(flatIds.includes('redaksjonsinnsikt'));
assert.ok(!flatIds.includes('oppgaver'));

const kalender = adminNavItems.find((item) => item.id === 'redaksjonell-kalender');
assert.ok(kalender);
assert.equal(kalender.href, adminHubRoutes.kalender);

const innsikt = adminNavItems.find((item) => item.id === 'redaksjonsinnsikt');
assert.ok(innsikt);
assert.equal(innsikt.href, adminHubRoutes.innsikt);
assert.equal(innsikt.href, routes.adminRedaksjonsinnsikt);

const innspill = adminNavItems.find((item) => item.id === 'innspill');
assert.ok(innspill);
assert.equal(innspill.href, routes.adminInnspill);
assert.equal(innspill.badgeCountKey, 'site_feedback_ny');

const kontakt = adminNavItems.find((item) => item.id === 'kontaktmeldinger');
assert.ok(kontakt);
assert.equal(kontakt.href, routes.adminKontaktmeldinger);
assert.equal(kontakt.badgeCountKey, 'contact_messages_ny');

const bloggArtikler = adminNavItems.find((item) => item.id === 'blogg-artikler');
assert.ok(bloggArtikler);
assert.equal(bloggArtikler.title, 'Artikler og utkast');

const statistikk = adminNavItems.find((item) => item.id === 'statistikk');
assert.ok(statistikk);
assert.equal(statistikk.href, adminHubRoutes.statistikk);

const omFm = adminNavItems.find((item) => item.id === 'om-folkets-meninger');
assert.ok(omFm);
assert.equal(omFm.title, 'Om Folkets Meninger');
assert.equal(omFm.href, adminHubRoutes.innhold.omFolketsMeninger);

const bloggHref = adminNavItems.find((item) => item.id === 'blogg-artikler');
assert.ok(bloggHref);
assert.equal(bloggHref.href, `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`);

const vurder = adminNavItems.find((item) => item.id === 'godkjenning');
assert.ok(vurder);
assert.equal(vurder.href, routes.adminGodkjenning);

const dataSection = adminHubSections.find((s) => s.id === 'data');
assert.ok(dataSection);

const verktoy = adminNavItems.find((item) => item.id === 'verktoy');
assert.ok(verktoy);
assert.equal(verktoy.title, 'Drift & verktøy');
assert.equal(verktoy.href, adminHubRoutes.drift.verktoy);
assert.equal(verktoy.href, routes.adminVerktoy);

assert.equal(adminNavIsActive(adminHubRoutes.data.appensFremtid, routes.adminForslag), true);
assert.equal(adminNavIsActive(routes.admin, routes.admin), true);

console.log('admin/nav.test.ts: ok');