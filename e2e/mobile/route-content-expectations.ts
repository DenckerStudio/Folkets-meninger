/** Shared copy/selectors for prod mobile smoke (Playwright + Appium). */

export const SAK_LOADING_EMPTY_COPY =
  'Saker hentes fra Stortinget. Hvis listen er tom, prøv igjen om litt.';

export const SAK_LIST_COUNT_RE = /Listen viser \d+ saker fra Stortingets sesjon/;

export const AVSTEMNINGER_LOADING_LABEL = 'Laster avstemninger';

export const AVSTEMNINGER_OPEN_EMPTY_TITLE = 'Ingen åpne avstemninger akkurat nå';

/** Whole-page empty when there are no polls in the system at all. */
export const AVSTEMNINGER_PAGE_EMPTY_TITLE = 'Ingen avstemninger er publisert ennå';

export const AVSTEMNINGER_OPEN_SECTION_HEADING = 'Åpne nå';

export const AVSTEMNINGER_OPEN_SECTION_SELECTOR =
  'section[aria-labelledby="avstemninger-apne-na-heading"]';

export const AVSTEMNINGER_OPEN_EMPTY_DESCRIPTION = 'Nye avstemninger vises her når de åpner.';

export const SAK_DETAIL_LINK_SUBSTRING = '/dashboard/sak/';

export const POLL_LIST_ITEM_SELECTOR = '[data-dashboard-list-item]';