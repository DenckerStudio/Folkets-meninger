import { LandingFooter } from '@/components/landing-footer';
import { GuestNavVisibilityProvider } from '@/components/guest-nav-visibility-provider';
import { loadCachedGuestHiddenNavHrefs } from '@/lib/public-pages/cached-listing-visibility';
import { routes } from '@/lib/routes';

/** Loads cached guest nav visibility for marketing footer only (not root layout). */
export async function MarketingFooterVisibility() {
  let hiddenHrefs: string[];
  try {
    hiddenHrefs = await loadCachedGuestHiddenNavHrefs();
  } catch (error) {
    console.error('MarketingFooterVisibility:', error);
    hiddenHrefs = [routes.folketsMeninger, routes.innsikt];
  }

  return (
    <GuestNavVisibilityProvider hiddenHrefs={hiddenHrefs}>
      <LandingFooter />
    </GuestNavVisibilityProvider>
  );
}