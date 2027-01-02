import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { GuestNavVisibilityProvider } from '@/components/guest-nav-visibility-provider';
import { loadCachedGuestHiddenNavHrefs } from '@/lib/public-pages/cached-listing-visibility';
import { routes } from '@/lib/routes';

/** Public canonical blog routes use the same chrome as the dashboard, without an auth gate. */
export default async function BloggLayout({ children }: { children: React.ReactNode }) {
  let hiddenHrefs: string[];
  try {
    hiddenHrefs = await loadCachedGuestHiddenNavHrefs();
  } catch (error) {
    console.error('BloggLayout guest nav visibility:', error);
    hiddenHrefs = [routes.folketsMeninger, routes.innsikt];
  }
  return (
    <GuestNavVisibilityProvider hiddenHrefs={hiddenHrefs}>
      <DashboardShell><div className="pb-8 md:pb-24">{children}</div></DashboardShell>
    </GuestNavVisibilityProvider>
  );
}
