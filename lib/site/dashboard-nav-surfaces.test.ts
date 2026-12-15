import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  collectDashboardNavSurfaces,
  hrefCountInSurface,
  NAV_DEDUP_TARGETS,
} from '@/lib/site/dashboard-nav-surfaces';

describe('dashboard nav deduplication', () => {
  const cases = [
    { isLoggedIn: true, inDashboard: true, isAdmin: true },
    { isLoggedIn: true, inDashboard: true, isAdmin: false },
    { isLoggedIn: true, inDashboard: false, isAdmin: true },
    { isLoggedIn: false, inDashboard: false, isAdmin: false },
  ] as const;

  for (const options of cases) {
    it(`each href appears at most once per surface (${JSON.stringify(options)})`, () => {
      const surfaces = collectDashboardNavSurfaces(options);
      for (const [name, hrefs] of Object.entries(surfaces)) {
        const seen = new Set<string>();
        for (const href of hrefs) {
          assert.equal(
            seen.has(href),
            false,
            `duplicate ${href} on ${name} for ${JSON.stringify(options)}`,
          );
          seen.add(href);
        }
      }
    });
  }

  it('Min side only appears in sidebars, not header or profile', () => {
    const surfaces = collectDashboardNavSurfaces({
      isLoggedIn: true,
      inDashboard: true,
      isAdmin: true,
    });
    assert.equal(hrefCountInSurface(surfaces.header, NAV_DEDUP_TARGETS.minSide), 0);
    assert.equal(hrefCountInSurface(surfaces.profileMenu, NAV_DEDUP_TARGETS.minSide), 0);
    assert.equal(hrefCountInSurface(surfaces.desktopSidebar, NAV_DEDUP_TARGETS.minSide), 1);
    assert.equal(hrefCountInSurface(surfaces.mobileSidebar, NAV_DEDUP_TARGETS.minSide), 1);
  });

  it('Admin only in profile menu and only for admins', () => {
    const adminSurfaces = collectDashboardNavSurfaces({
      isLoggedIn: true,
      inDashboard: true,
      isAdmin: true,
    });
    assert.equal(hrefCountInSurface(adminSurfaces.desktopSidebar, NAV_DEDUP_TARGETS.admin), 0);
    assert.equal(hrefCountInSurface(adminSurfaces.mobileSidebar, NAV_DEDUP_TARGETS.admin), 0);
    assert.equal(hrefCountInSurface(adminSurfaces.header, NAV_DEDUP_TARGETS.admin), 0);
    assert.equal(hrefCountInSurface(adminSurfaces.profileMenu, NAV_DEDUP_TARGETS.admin), 1);

    const memberSurfaces = collectDashboardNavSurfaces({
      isLoggedIn: true,
      inDashboard: true,
      isAdmin: false,
    });
    for (const hrefs of Object.values(memberSurfaces)) {
      assert.equal(hrefCountInSurface(hrefs, NAV_DEDUP_TARGETS.admin), 0);
    }
  });
});