import type { LucideIcon } from 'lucide-react';
import {
  BarChart2,
  Calendar,
  FileEdit,
  Lightbulb,
  MessagesSquare,
  Scale,
  Search,
  Shield,
  UserRound,
  Users,
  Vote,
} from 'lucide-react';
import { DASHBOARD_PREFIX, routes } from '@/lib/routes';

export type NavIsActive = (pathname: string) => boolean;

export type SiteNavLinkItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
  isActive?: NavIsActive;
  /** Shown with a lock for guests — route requires login via middleware. */
  loginRequired?: boolean;
};

export type PrimaryNavLink = {
  label: string;
  href: string;
  isActive: NavIsActive;
};

export const isFolketsMeningerActive: NavIsActive = (pathname) =>
  pathname === routes.dashboard ||
  pathname === routes.folketsMeninger ||
  pathname.startsWith(`${routes.folketsMeninger}/`);

export const isSakerActive: NavIsActive = (pathname) =>
  pathname === routes.saker ||
  pathname.startsWith(`${routes.saker}/`) ||
  pathname.startsWith(`${DASHBOARD_PREFIX}/sak/`);

/** @deprecated Use `isSakerActive`. */
export const isUtforskActive = isSakerActive;

export const isPolitikereActive: NavIsActive = (pathname) =>
  pathname.startsWith(routes.politikere) || pathname.startsWith(routes.representanter);

export const isAvstemningerActive: NavIsActive = (pathname) =>
  pathname === routes.avstemninger || pathname.startsWith(`${routes.avstemninger}/`);

export const isHoringerActive: NavIsActive = (pathname) =>
  pathname === routes.horinger || pathname.startsWith(`${routes.horinger}/`);

export const isForslagActive: NavIsActive = (pathname) =>
  pathname === routes.forslag ||
  pathname.startsWith(`${routes.forslag}/`) ||
  pathname === `${DASHBOARD_PREFIX}/forslag` ||
  pathname.startsWith(`${DASHBOARD_PREFIX}/forslag/`);

export const isKalenderActive: NavIsActive = (pathname) =>
  pathname === routes.kalender || pathname.startsWith(`${routes.kalender}/`);

export const isMinSideActive: NavIsActive = (pathname) => pathname.startsWith(routes.minSide);

export const isValgomatActive: NavIsActive = (pathname) =>
  pathname === routes.valgomat || pathname.startsWith(`${routes.valgomat}/`);

export const isOmOssActive: NavIsActive = (pathname) =>
  pathname === '/' || pathname === routes.home;

export const isInnsiktActive: NavIsActive = (pathname) =>
  pathname === routes.innsikt || pathname.startsWith(`${routes.innsikt}/`);

export const isAdminActive: NavIsActive = (pathname) =>
  pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);

/** Core product areas — header primary tabs and top of dashboard sidebar. */
export const coreNavItems: SiteNavLinkItem[] = [
  {
    title: 'Folkets meninger',
    href: routes.folketsMeninger,
    icon: MessagesSquare,
    isActive: isFolketsMeningerActive,
  },
  {
    title: 'Saker',
    href: routes.saker,
    icon: Search,
    isActive: isSakerActive,
  },
  {
    title: 'Avstemninger',
    href: routes.avstemninger,
    icon: Vote,
    isActive: isAvstemningerActive,
  },
  {
    title: 'Høringer',
    href: routes.horinger,
    icon: FileEdit,
    isActive: isHoringerActive,
  },
];

/** Secondary dashboard destinations — sidebar only (not repeated in header «Mer»). */
export const extendedNavItems: SiteNavLinkItem[] = [
  {
    title: 'Politikere',
    href: routes.politikere,
    icon: Users,
    isActive: isPolitikereActive,
  },
  {
    title: 'Kalender',
    href: routes.kalender,
    icon: Calendar,
    isActive: isKalenderActive,
  },
  {
    title: 'Innsikt',
    href: routes.innsikt,
    icon: BarChart2,
    isActive: isInnsiktActive,
    loginRequired: true,
  },
  {
    title: 'Valgomat',
    href: routes.valgomat,
    icon: Scale,
    isActive: isValgomatActive,
    loginRequired: true,
  },
  {
    title: 'Appens fremtid',
    href: routes.forslag,
    icon: Lightbulb,
    isActive: isForslagActive,
    loginRequired: true,
  },
];

/** Account — sidebar bottom; profile menu on header. */
export const accountNavItems: SiteNavLinkItem[] = [
  {
    title: 'Min side',
    href: routes.minSide,
    icon: UserRound,
    isActive: isMinSideActive,
    loginRequired: true,
  },
];

/** Appended for admins only — not in static sidebar/mobile arrays. */
export const adminAccountNavItem: SiteNavLinkItem = {
  title: 'Admin',
  href: routes.admin,
  icon: Shield,
  isActive: isAdminActive,
  loginRequired: true,
};

/** Flat desktop primary nav — core items only, no «Mer» overflow. */
export const desktopPrimaryNavLinks: PrimaryNavLink[] = coreNavItems.map((item) => ({
  label: item.title,
  href: item.href,
  isActive: item.isActive ?? (() => false),
}));

/** Logged-in header entry — visible outside the profile menu. */
export const loggedInHeaderNavLink: PrimaryNavLink = {
  label: 'Min side',
  href: routes.minSide,
  isActive: isMinSideActive,
};

export function headerPrimaryNavLinks(isLoggedIn: boolean): PrimaryNavLink[] {
  if (!isLoggedIn) return desktopPrimaryNavLinks;
  return [...desktopPrimaryNavLinks, loggedInHeaderNavLink];
}

/**
 * Dashboard sidebar + mobile drawer — single in-app nav surface.
 * Header primary/Mer are hidden on dashboard routes.
 */
export const dashboardSidebarNavItems: SiteNavLinkItem[] = [
  ...coreNavItems,
  ...extendedNavItems,
  ...accountNavItems,
];

export function dashboardSidebarNavItemsForAdmin(isAdmin: boolean): SiteNavLinkItem[] {
  if (!isAdmin) return dashboardSidebarNavItems;
  return [...dashboardSidebarNavItems, adminAccountNavItem];
}

/** All dashboard nav hrefs — used to guard against duplicate header entries. */
export const dashboardNavHrefs = new Set([
  ...dashboardSidebarNavItems.map((item) => item.href),
  routes.admin,
]);