import { unstable_cache } from 'next/cache';
import { hasPublicFolketsMeningerListingContent } from '@/lib/public-pages/folkets-meninger-public-listing';
import { hasPublicInnsiktListingContent } from '@/lib/public-pages/innsikt-public-listing';
import {
  guestHiddenNavHrefsFromVisibility,
  type PublicListingVisibility,
} from '@/lib/public-pages/guest-nav-visibility';

export const PUBLIC_LISTING_VISIBILITY_CACHE_KEY = 'public-listing-visibility';
export const PUBLIC_LISTING_VISIBILITY_REVALIDATE_SECONDS = 600;

/** Safe default on errors: treat listings as empty so guest links stay hidden. */
export const EMPTY_PUBLIC_LISTING_VISIBILITY: PublicListingVisibility = {
  folketsMeninger: false,
  innsikt: false,
};

async function readPublicListingVisibilityUncached(): Promise<PublicListingVisibility> {
  try {
    const [folketsMeninger, innsikt] = await Promise.all([
      hasPublicFolketsMeningerListingContent(),
      hasPublicInnsiktListingContent(),
    ]);
    return { folketsMeninger, innsikt };
  } catch (error) {
    console.error('readPublicListingVisibilityUncached:', error);
    return EMPTY_PUBLIC_LISTING_VISIBILITY;
  }
}

export const getCachedPublicListingVisibility = unstable_cache(
  readPublicListingVisibilityUncached,
  [PUBLIC_LISTING_VISIBILITY_CACHE_KEY],
  {
    revalidate: PUBLIC_LISTING_VISIBILITY_REVALIDATE_SECONDS,
    tags: [PUBLIC_LISTING_VISIBILITY_CACHE_KEY],
  },
);

export async function loadCachedPublicListingVisibility(): Promise<PublicListingVisibility> {
  return getCachedPublicListingVisibility();
}

export async function loadCachedGuestHiddenNavHrefs(): Promise<string[]> {
  const visibility = await loadCachedPublicListingVisibility();
  return guestHiddenNavHrefsFromVisibility(visibility);
}