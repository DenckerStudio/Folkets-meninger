import { LandingFooter } from '@/components/landing-footer';
import { GuestNavVisibilityProvider } from '@/components/guest-nav-visibility-provider';
import { loadCachedGuestHiddenNavHrefs } from '@/lib/public-pages/cached-listing-visibility';
import { isPublicDonationsEnabled } from '@/lib/product/flags';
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

  const publicDonationsEnabled = isPublicDonationsEnabled();

  return (
    <GuestNavVisibilityProvider hiddenHrefs={hiddenHrefs}>
      <LandingFooter publicDonationsEnabled={publicDonationsEnabled} />
    </GuestNavVisibilityProvider>
  );
}