/**
 * Minimum public listings before we index a hub page and show it to guests in nav.
 * Folkets meninger: at least one non-removed opinion visible via RLS.
 * Innsikt: at least one sak with enough historic anonymous votes (same bar as the page list).
 */
export const MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING = 1;

/** Matches when the innsikt page leaves the empty state (one qualifying aggregate row). */
export const MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING = 1;

export function meetsFolketsMeningerListingThreshold(publishedOpinionCount: number): boolean {
  return publishedOpinionCount >= MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING;
}

export function meetsInnsiktListingThreshold(qualifyingIssueCount: number): boolean {
  return qualifyingIssueCount >= MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING;
}