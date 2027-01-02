import assert from 'node:assert/strict';
import { adminHubSections, adminNavIsActive, adminNavItems } from '@/lib/admin/nav';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { publiseringsstudioApprovalHref } from '@/lib/admin/publishing-studio/navigation';
import { routes } from '@/lib/routes';

const flatIds = adminNavItems.map((item) => item.id);
assert.ok(flatIds.includes('godkjenning'), 'Køen skal finnes i kommandosøk og gamle lenker');
const primaryItems = adminHubSections.flatMap((s) => s.items);
assert.ok(!primaryItems.some((item) => item.id === 'godkjenning'), 'Bare én publiseringsinngang i sidemenyen');
const studio = primaryItems.find((item) => item.id === 'publiseringsstudio');
assert.equal(studio?.href, publiseringsstudioApprovalHref());
assert.equal(studio?.badgeCountKey, 'godkjenning_pending');
assert.equal(adminNavIsActive(adminHubRoutes.innhold.publiseringsstudio, studio!.href!, '?fane=blogg'), true);
assert.equal(adminNavIsActive(adminHubRoutes.innhold.publiseringsstudio, studio!.href!, '?fane=godkjenning&type=vurdering'), true);
assert.ok(!flatIds.includes('redaksjonspult'));
assert.ok(!flatIds.includes('verktoy'));
assert.ok(!flatIds.includes('blogg-artikler'));
assert.ok(!flatIds.includes('ord-vs-handling'));
assert.ok(!flatIds.includes('om-folkets-meninger'));
assert.ok(flatIds.includes('henvendelser'));
assert.ok(!flatIds.includes('innspill'));
assert.ok(!flatIds.includes('kontaktmeldinger'));
assert.ok(flatIds.includes('begrepsliste'));
assert.ok(flatIds.includes('sak-avstemning'));
assert.ok(flatIds.includes('publiseringsstudio'));
assert.ok(flatIds.includes('appens-fremtid'));
assert.ok(flatIds.includes('redaksjonell-kalender'));
assert.ok(flatIds.includes('redaksjonsinnsikt'));
assert.ok(flatIds.includes('drift-og-helse'));
assert.ok(flatIds.includes('valgomat-partistandpunkt'));
assert.ok(flatIds.includes('datakilder-indeks'));
assert.ok(!flatIds.includes('kilder'));
assert.ok(!flatIds.includes('embeddings'));
assert.ok(!flatIds.includes('oppgaver'));

const sectionLabels = adminHubSections.map((s) => s.label);
assert.deepEqual(sectionLabels, [
  'Oversikt',
  'Publisering',
  'Saker og research',
  'Brukere',
]);

assert.ok(!adminHubSections.flatMap((s) => s.items).some((item) => item.id === 'vekkerklokke-rapport'));
assert.ok(!adminHubSections.flatMap((s) => s.items).some((item) => item.id === 'argumentkart'));
assert.ok(flatIds.includes('vekkerklokke-rapport'));
assert.ok(flatIds.includes('argumentkart'));

const kalender = adminNavItems.find((item) => item.id === 'redaksjonell-kalender');
assert.ok(kalender);
assert.equal(kalender.href, adminHubRoutes.kalender);

const innsikt = adminNavItems.find((item) => item.id === 'redaksjonsinnsikt');
assert.ok(innsikt);
assert.equal(innsikt.href, adminHubRoutes.innsikt);

const statistikk = adminNavItems.find((item) => item.id === 'statistikk');
assert.ok(statistikk);
assert.equal(statistikk.href, adminHubRoutes.statistikk);

const vurder = adminNavItems.find((item) => item.id === 'godkjenning');
assert.ok(vurder);
assert.equal(vurder.href, routes.adminGodkjenning);

assert.equal(adminNavIsActive(adminHubRoutes.data.appensFremtid, routes.adminForslag), true);
assert.equal(adminNavIsActive(routes.admin, routes.admin), true);
assert.equal(
  adminNavIsActive(
    adminHubRoutes.innhold.publiseringsstudio,
    adminHubRoutes.innhold.publiseringsstudio,
    '?fane=blogg',
  ),
  true,
);
assert.equal(
  adminNavIsActive(
    adminHubRoutes.innhold.publiseringsstudio,
    `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
    '?fane=some',
  ),
  false,
);
assert.equal(
  adminNavIsActive(
    adminHubRoutes.data.researchArgumentkart,
    adminHubRoutes.data.research,
  ),
  true,
);
assert.equal(
  adminNavIsActive(
    adminHubRoutes.innhold.vekkerklokkeRapporter,
    adminHubRoutes.godkjenning,
  ),
  true,
);

console.log('admin/nav.test.ts: ok');