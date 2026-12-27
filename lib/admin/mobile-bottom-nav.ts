import type { LucideIcon } from 'lucide-react';
import { ClipboardCheck, LayoutDashboard, Megaphone, MoreHorizontal, BarChart3 } from 'lucide-react';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export type AdminMobileBottomNavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Matcher adminNav badgeCountKey når satt. */
  badgeCountKey?: string;
  /** Kun for «Mer» — åpner arkmeny, ikke navigasjon. */
  opensSheet?: boolean;
};

/** Primær mobilnavigasjon — synk med godkjent moderniseringsplan (del 1A). */
export const ADMIN_MOBILE_BOTTOM_NAV_ITEMS: readonly AdminMobileBottomNavItem[] = [
  {
    id: 'oversikt',
    label: 'Oversikt',
    href: adminHubRoutes.oversikt,
    icon: LayoutDashboard,
  },
  {
    id: 'godkjenning',
    label: 'Utkastkø',
    href: adminHubRoutes.godkjenning,
    icon: ClipboardCheck,
    badgeCountKey: 'godkjenning_pending',
  },
  {
    id: 'publiser',
    label: 'Publiser',
    href: adminHubRoutes.innhold.publiseringsstudio,
    icon: Megaphone,
  },
  {
    id: 'statistikk',
    label: 'Statistikk',
    href: adminHubRoutes.statistikk,
    icon: BarChart3,
  },
  {
    id: 'mer',
    label: 'Mer',
    href: adminHubRoutes.oversikt,
    icon: MoreHorizontal,
    opensSheet: true,
  },
] as const;

export function adminMobileBottomNavIsActive(
  pathname: string,
  href: string,
  search = '',
): boolean {
  const normPath = pathname.replace(/\/$/, '') || '/';
  const [rawPath, queryString] = href.split('?');
  const hrefPath = (rawPath.replace(/\/$/, '') || '/') as string;
  const hrefQuery = new URLSearchParams(queryString ?? '');
  const currentQuery = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  if (hrefPath === adminHubRoutes.oversikt) {
    return normPath === adminHubRoutes.oversikt;
  }

  if (hrefPath === adminHubRoutes.godkjenning) {
    return normPath === adminHubRoutes.godkjenning || normPath.startsWith(`${adminHubRoutes.godkjenning}/`);
  }

  if (hrefPath === adminHubRoutes.innhold.publiseringsstudio) {
    return normPath === hrefPath || normPath.startsWith(`${hrefPath}/`);
  }

  if (hrefPath === adminHubRoutes.statistikk) {
    return normPath === adminHubRoutes.statistikk || normPath.startsWith(`${adminHubRoutes.statistikk}/`);
  }

  if ([...hrefQuery.keys()].length > 0) {
    if (normPath !== hrefPath) return false;
    for (const [key, value] of hrefQuery) {
      if (currentQuery.get(key) !== value) return false;
    }
    return true;
  }

  return normPath === hrefPath || normPath.startsWith(`${hrefPath}/`);
}