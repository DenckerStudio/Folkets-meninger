import { profileMenuNavigationHrefs } from '@/lib/profile/profile-menu-entries';
import { ADMIN_URL, routes } from '@/lib/routes';
import {
  dashboardSidebarNavItems,
  headerPrimaryNavLinks,
} from '@/lib/site-nav-links';

export type DashboardNavSurface =
  | 'header'
  | 'desktopSidebar'
  | 'mobileSidebar'
  | 'profileMenu';

export function headerNavHrefs(options: { isLoggedIn: boolean; inDashboard: boolean }): string[] {
  const { isLoggedIn, inDashboard } = options;
  if (inDashboard && isLoggedIn) {
    return [];
  }
  return headerPrimaryNavLinks(isLoggedIn).map((link) => link.href);
}

export function sidebarNavHrefs(): string[] {
  return dashboardSidebarNavItems.map((item) => item.href);
}

export function collectDashboardNavSurfaces(options: {
  isLoggedIn: boolean;
  inDashboard: boolean;
  isAdmin: boolean;
}): Record<DashboardNavSurface, string[]> {
  const sidebar = sidebarNavHrefs();
  return {
    header: headerNavHrefs(options),
    desktopSidebar: sidebar,
    mobileSidebar: sidebar,
    profileMenu: profileMenuNavigationHrefs(options.isAdmin),
  };
}

export function hrefCountInSurface(hrefs: string[], target: string): number {
  return hrefs.filter((href) => href === target).length;
}

export const NAV_DEDUP_TARGETS = {
  minSide: routes.minSide,
  admin: ADMIN_URL,
} as const;