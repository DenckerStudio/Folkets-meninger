import { hasPublicFolketsMeningerListingContent } from '@/lib/public-pages/folkets-meninger-public-listing';
import { hasPublicInnsiktListingContent } from '@/lib/public-pages/innsikt-public-listing';
import { routes } from '@/lib/routes';

export type PublicListingVisibility = {
  folketsMeninger: boolean;
  innsikt: boolean;
};

export async function loadPublicListingVisibility(): Promise<PublicListingVisibility> {
  const [folketsMeninger, innsikt] = await Promise.all([
    hasPublicFolketsMeningerListingContent(),
    hasPublicInnsiktListingContent(),
  ]);
  return { folketsMeninger, innsikt };
}

/** Dashboard/footer hrefs to omit for signed-out visitors when the listing is still empty. */
export function guestHiddenNavHrefsFromVisibility(visibility: PublicListingVisibility): string[] {
  const hidden: string[] = [];
  if (!visibility.folketsMeninger) hidden.push(routes.folketsMeninger);
  if (!visibility.innsikt) hidden.push(routes.innsikt);
  return hidden;
}

export async function loadGuestHiddenNavHrefs(): Promise<string[]> {
  const visibility = await loadPublicListingVisibility();
  return guestHiddenNavHrefsFromVisibility(visibility);
}

export function isHrefHiddenForGuest(href: string, hiddenHrefs: ReadonlySet<string>, isLoggedIn: boolean): boolean {
  if (isLoggedIn) return false;
  return hiddenHrefs.has(href);
}