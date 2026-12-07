import type { Metadata } from 'next';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { GuestNavVisibilityProvider } from '@/components/guest-nav-visibility-provider';
import { loadCachedGuestHiddenNavHrefs } from '@/lib/public-pages/cached-listing-visibility';
import { routes } from '@/lib/routes';

export const metadata: Metadata = {
  title: 'Dashboard | Folkets Meninger',
  description: 'Folkets meninger, saker, avstemninger og høringer.',
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let hiddenHrefs: string[];
  try {
    hiddenHrefs = await loadCachedGuestHiddenNavHrefs();
  } catch (error) {
    console.error('DashboardLayout guest nav visibility:', error);
    hiddenHrefs = [routes.folketsMeninger, routes.innsikt];
  }

  return (
    <GuestNavVisibilityProvider hiddenHrefs={hiddenHrefs}>
      <DashboardShell>{children}</DashboardShell>
    </GuestNavVisibilityProvider>
  );
}