import type { LucideIcon } from 'lucide-react';
import {
  BarChart2,
  Calendar,
  FileEdit,
  HelpCircle,
  Home,
  Lightbulb,
  MessagesSquare,
  Network,
  Newspaper,
  Scale,
  Search,
  TextSearch,
  UserRound,
  Users,
  Vote,
} from 'lucide-react';
import { ADMIN_URL, DASHBOARD_PREFIX, routes } from '@/lib/routes';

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

export const isSporsmalActive: NavIsActive = (pathname) =>
  pathname === routes.sporsmal || pathname.startsWith(`${routes.sporsmal}/`);

export const isTverrsokActive: NavIsActive = (pathname) =>
  pathname === routes.tverrsok || pathname.startsWith(`${routes.tverrsok}/`);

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

export const isBloggActive: NavIsActive = (pathname) =>
  pathname === routes.blogg || pathname.startsWith(`${routes.blogg}/`);

export const isMinSideActive: NavIsActive = (pathname) => pathname.startsWith(routes.minSide);

export const isValgomatActive: NavIsActive = (pathname) =>
  pathname === routes.valgomat || pathname.startsWith(`${routes.valgomat}/`);

export const isPartikartetActive: NavIsActive = (pathname) =>
  pathname === routes.partikartet || pathname.startsWith(`${routes.partikartet}/`);

export const isForsideActive: NavIsActive = (pathname) =>
  pathname === routes.home || pathname === '/';

export const isOmOssActive: NavIsActive = (pathname) => pathname === routes.omOss;

export const isInnsiktActive: NavIsActive = (pathname) =>
  pathname === routes.innsikt || pathname.startsWith(`${routes.innsikt}/`);

export const isAdminActive: NavIsActive = (pathname) =>
  pathname === routes.admin || pathname.startsWith(`${routes.admin}/`);

/** Public marketing home — first in app nav surfaces (not a dashboard route). */
export const forsideNavItem: SiteNavLinkItem = {
  title: 'Forside',
  href: routes.home,
  icon: Home,
  isActive: isForsideActive,
};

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
    title: 'Spørsmål',
    href: routes.sporsmal,
    icon: HelpCircle,
    isActive: isSporsmalActive,
  },
  {
    title: 'Søk',
    href: routes.tverrsok,
    icon: TextSearch,
    isActive: isTverrsokActive,
  },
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
    title: 'Blogg',
    href: routes.blogg,
    icon: Newspaper,
    isActive: isBloggActive,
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
  },
  {
    title: 'Partikartet',
    href: routes.partikartet,
    icon: Network,
    isActive: isPartikartetActive,
    description: 'Enighetsmatrise og allianser mellom partiene',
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

/** Profilmeny (admin) — ikke i sidenav. */
export const adminProfileNavItem = {
  title: 'Admin',
  href: ADMIN_URL,
  isActive: isAdminActive,
} as const;

export const forsidePrimaryNavLink: PrimaryNavLink = {
  label: forsideNavItem.title,
  href: forsideNavItem.href,
  isActive: forsideNavItem.isActive ?? (() => false),
};

/** Flat desktop primary nav — forside plus core items, no «Mer» overflow. */
export const desktopPrimaryNavLinks: PrimaryNavLink[] = [
  forsidePrimaryNavLink,
  ...coreNavItems.map((item) => ({
    label: item.title,
    href: item.href,
    isActive: item.isActive ?? (() => false),
  })),
];

export function headerPrimaryNavLinks(_isLoggedIn: boolean): PrimaryNavLink[] {
  return desktopPrimaryNavLinks;
}

/**
 * Dashboard sidebar + mobile drawer — single in-app nav surface.
 * Header primary/Mer are hidden on dashboard routes.
 */
export const dashboardSidebarNavItems: SiteNavLinkItem[] = [
  forsideNavItem,
  ...coreNavItems,
  ...extendedNavItems,
  ...accountNavItems,
];

/** @deprecated Use `dashboardSidebarNavItems` — admin is profile-only. */
export function dashboardSidebarNavItemsForAdmin(_isAdmin: boolean): SiteNavLinkItem[] {
  return dashboardSidebarNavItems;
}

/** All dashboard nav hrefs — used to guard against duplicate header entries. */
export const dashboardNavHrefs = new Set([
  ...dashboardSidebarNavItems.map((item) => item.href),
  ADMIN_URL,
]);