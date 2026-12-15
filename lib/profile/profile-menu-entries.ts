import type { LucideIcon } from 'lucide-react';
import { LogOut, Settings, Shield } from 'lucide-react';
import {
  buildMinSideMainNavItems,
  minSideSectionHref,
} from '@/lib/min-side/sections';
import { ADMIN_URL } from '@/lib/routes';

export type ProfileMenuEntry = {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  destructive?: boolean;
};

/** Kontopunkter i profilmenyen (desktop dropdown og mobil sheet). */
export function buildProfileMenuEntries(isAdmin: boolean): ProfileMenuEntry[] {
  const items: ProfileMenuEntry[] = buildMinSideMainNavItems()
    .filter((item) => item.id !== 'paavirkning')
    .map((item) => ({
      id: item.id,
      label: item.label,
      icon: item.icon,
      href: item.href,
    }));

  items.push({
    id: 'innstillinger',
    label: 'Innstillinger',
    icon: Settings,
    href: minSideSectionHref('innstillinger'),
  });

  if (isAdmin) {
    items.push({
      id: 'admin',
      label: 'Admin',
      icon: Shield,
    });
  }

  items.push({
    id: 'logout',
    label: 'Logg ut',
    icon: LogOut,
    destructive: true,
  });

  return items;
}

/** Navigasjonsmål med href (ekskluderer «Logg ut» og admin). */
export function profileMenuNavigationHrefs(isAdmin: boolean): string[] {
  const hrefs = buildMinSideMainNavItems()
    .filter((item) => item.id !== 'paavirkning')
    .map((item) => item.href);
  hrefs.push(minSideSectionHref('innstillinger'));
  if (isAdmin) {
    hrefs.push(ADMIN_URL);
  }
  return hrefs;
}