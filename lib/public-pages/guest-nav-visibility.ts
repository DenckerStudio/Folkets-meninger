import { loadCachedPublicListingVisibility } from '@/lib/public-pages/cached-listing-visibility';
import { routes } from '@/lib/routes';

export type PublicListingVisibility = {
  folketsMeninger: boolean;
  innsikt: boolean;
};

/** Cached listing visibility (10 min). Used by sitemap and metadata. */
export async function loadPublicListingVisibility(): Promise<PublicListingVisibility> {
  return loadCachedPublicListingVisibility();
}

/** Dashboard/footer hrefs to omit for signed-out visitors when the listing is still empty. */
export function guestHiddenNavHrefsFromVisibility(visibility: PublicListingVisibility): string[] {
  const hidden: string[] = [];
  if (!visibility.folketsMeninger) hidden.push(routes.folketsMeninger);
  if (!visibility.innsikt) hidden.push(routes.innsikt);
  return hidden;
}

export function isHrefHiddenForGuest(href: string, hiddenHrefs: ReadonlySet<string>, isLoggedIn: boolean): boolean {
  if (isLoggedIn) return false;
  return hiddenHrefs.has(href);
}