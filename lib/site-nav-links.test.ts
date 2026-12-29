import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accountNavItems,
  adminProfileNavItem,
  coreNavItems,
  forsideNavItem,
  dashboardNavHrefs,
  dashboardSidebarNavItems,
  dashboardSidebarNavItemsForAdmin,
  desktopPrimaryNavLinks,
  headerPrimaryNavLinks,
  extendedNavItems,
  isUtforskActive,
} from '@/lib/site-nav-links';
import { ADMIN_URL, DASHBOARD_PREFIX, routes } from '@/lib/routes';

test('sporsmal is in extendedNavItems without loginRequired', () => {
  const sporsmal = extendedNavItems.find((item) => item.href === routes.sporsmal);
  assert.ok(sporsmal);
  assert.equal(sporsmal.title, 'Spørsmål');
  assert.equal(sporsmal.loginRequired, undefined);
  assert.equal(extendedNavItems[0]?.href, routes.sporsmal);
  assert.equal(extendedNavItems[1]?.href, routes.tverrsok);
  assert.equal(extendedNavItems[2]?.href, routes.politikere);
});

test('dashboard sidebar is composed from core, extended, and account tiers', () => {
  assert.deepEqual(
    dashboardSidebarNavItems.map((item) => item.href),
    [forsideNavItem, ...coreNavItems, ...extendedNavItems, ...accountNavItems].map((item) => item.href),
  );
});

test('desktop primary nav is Forside plus core items', () => {
  assert.equal(desktopPrimaryNavLinks.length, coreNavItems.length + 1);
  assert.equal(desktopPrimaryNavLinks[0]?.href, routes.home);
  assert.equal(desktopPrimaryNavLinks[0]?.label, forsideNavItem.title);
  for (const primary of desktopPrimaryNavLinks.slice(1)) {
    const core = coreNavItems.find((item) => item.href === primary.href);
    assert.ok(core, `missing core item for primary link ${primary.href}`);
    assert.equal(primary.label, core.title);
  }
});

test('primary nav does not repeat sidebar-only destinations', () => {
  const primaryHrefs = new Set(desktopPrimaryNavLinks.map((link) => link.href));
  for (const href of [...extendedNavItems, ...accountNavItems].map((item) => item.href)) {
    assert.equal(primaryHrefs.has(href), false, `primary nav should not include ${href}`);
  }
});

test('logged-in header does not add Min side', () => {
  assert.deepEqual(headerPrimaryNavLinks(false), desktopPrimaryNavLinks);
  assert.deepEqual(headerPrimaryNavLinks(true), desktopPrimaryNavLinks);
});

test('utforsk is active on sak pages and reels', () => {
  assert.equal(isUtforskActive(routes.saker), true);
  assert.equal(isUtforskActive(`${routes.saker}/reels`), true);
  assert.equal(isUtforskActive(`${DASHBOARD_PREFIX}/sak/123`), true);
});

test('every sidebar href is registered in dashboardNavHrefs', () => {
  for (const item of dashboardSidebarNavItems) {
    assert.ok(dashboardNavHrefs.has(item.href), item.href);
  }
});

test('folkets meninger is the first core destination', () => {
  assert.equal(coreNavItems[0]?.href, routes.folketsMeninger);
});

test('Chat is not a sidebar or primary destination', () => {
  assert.equal(
    extendedNavItems.some((item) => item.href === routes.chat),
    false,
  );
  assert.equal(
    dashboardSidebarNavItems.some((item) => item.href === routes.chat),
    false,
  );
  assert.equal(
    desktopPrimaryNavLinks.some((link) => link.href === routes.chat),
    false,
  );
});

test('appens fremtid is in extendedNavItems (not core)', () => {
  const item = extendedNavItems.find((entry) => entry.href === routes.forslag);
  assert.ok(item);
  assert.equal(item.title, 'Appens fremtid');
  assert.equal(routes.forslag, '/dashboard/appens-fremtid');

  const coreItem = coreNavItems.find((entry) => entry.href === routes.forslag);
  assert.equal(coreItem, undefined);
});

test('avstemninger is item index 2 in dashboard sidebar; politiker-hub still absent', () => {
  assert.equal(dashboardSidebarNavItems[0]?.href, routes.home);
  assert.equal(dashboardSidebarNavItems[3]?.href, routes.avstemninger);
  assert.equal(
    dashboardSidebarNavItems.some((item) => item.href === routes.politikerHub),
    false,
  );
});

test('blogg is in extendedNavItems without loginRequired', () => {
  const blogg = extendedNavItems.find((item) => item.href === routes.blogg);
  assert.ok(blogg);
  assert.equal(blogg.title, 'Blogg');
  assert.equal(blogg.loginRequired, undefined);
  assert.equal(blogg.isActive?.(routes.blogg), true);
  assert.equal(blogg.isActive?.('/blogg/eksempel'), true);
  assert.equal(blogg.isActive?.(routes.saker), false);
});

test('dashboard sidebar has exact title order', () => {
  const expectedTitles = [
    'Forside',
    'Folkets meninger',
    'Saker',
    'Avstemninger',
    'Høringer',
    'Spørsmål',
    'Søk',
    'Politikere',
    'Kalender',
    'Blogg',
    'Innsikt',
    'Valgomat',
    'Partikartet',
    'Appens fremtid',
    'Min side',
  ];
  const actualTitles = dashboardSidebarNavItems.map((item) => item.title);
  assert.deepEqual(actualTitles, expectedTitles);
});

test('sidebar does not include admin for admins or members', () => {
  assert.equal(dashboardSidebarNavItemsForAdmin(false).length, dashboardSidebarNavItems.length);
  assert.equal(dashboardSidebarNavItemsForAdmin(true).length, dashboardSidebarNavItems.length);
  assert.equal(
    dashboardSidebarNavItems.some((item) => item.href === ADMIN_URL),
    false,
  );
});

test('admin profile target uses external ADMIN_URL', () => {
  assert.equal(adminProfileNavItem.href, ADMIN_URL);
  assert.notEqual(ADMIN_URL, routes.admin);
  assert.match(ADMIN_URL, /^https:\/\//);
  assert.equal(adminProfileNavItem.isActive?.(routes.admin), true);
  assert.equal(adminProfileNavItem.isActive?.(`${routes.admin}/reels`), true);
  assert.equal(adminProfileNavItem.isActive?.(routes.minSide), false);
});