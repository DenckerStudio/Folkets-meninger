import type { LucideIcon } from 'lucide-react';
import { LogOut, Shield } from 'lucide-react';
import { MIN_SIDE_NAV_ITEMS } from '@/lib/min-side/sections';
import { ADMIN_URL } from '@/lib/routes';

export type ProfileMenuEntry = {
  id: string;
  label: string;
  icon: LucideIcon;
  destructive?: boolean;
};

/** Kontopunkter i profilmenyen (desktop dropdown og mobil sheet). */
export function buildProfileMenuEntries(isAdmin: boolean): ProfileMenuEntry[] {
  const items: ProfileMenuEntry[] = MIN_SIDE_NAV_ITEMS.filter((item) => item.id !== 'oversikt').map(
    (item) => ({
      id: item.id,
      label: item.label,
      icon: item.icon,
    }),
  );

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

/** Navigasjonsmål med href (ekskluderer «Logg ut»). */
export function profileMenuNavigationHrefs(isAdmin: boolean): string[] {
  const hrefs = MIN_SIDE_NAV_ITEMS.filter((item) => item.id !== 'oversikt').map((item) => item.href);
  if (isAdmin) {
    hrefs.push(ADMIN_URL);
  }
  return hrefs;
}