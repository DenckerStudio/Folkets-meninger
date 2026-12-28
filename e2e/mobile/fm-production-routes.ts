/**
 * Read-only production smoke routes for real mobile browsers (PWA today, Capacitor later).
 * Override base URL with `FM_MOBILE_BASE_URL` when testing other deploys or apps/mobile.
 */
export const FM_MOBILE_BASE_URL =
  process.env.FM_MOBILE_BASE_URL?.replace(/\/$/, '') ||
  'https://www.folkets-meninger.no';

export type MobileReadonlyRoute = {
  id: string;
  path: string;
  /** Playwright-friendly heading matcher */
  heading: RegExp | string;
};

export const MOBILE_READONLY_ROUTES: MobileReadonlyRoute[] = [
  {
    id: 'home',
    path: '/',
    heading: /Folkets forside|Aktuelt på Stortinget nå|Folkets Meninger|Slik fungerer det/i,
  },
  {
    id: 'saker',
    path: '/dashboard/saker',
    heading: 'Saker',
  },
  {
    id: 'avstemninger',
    path: '/dashboard/avstemninger',
    heading: 'Avstemninger',
  },
];

/** Pre-existing narrow-home quirk: document width 381px on some mobile viewports (informational only). */
export const HOME_NARROW_WIDTH_PX = 381;