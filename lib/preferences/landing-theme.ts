/** Marketing and public info pages — always light mode regardless of user theme prefs. */

const FORCE_LIGHT_EXACT = new Set([
  '/',
  '/innspill',
  '/om-oss',
  '/faq',
  '/apne-data',
  '/personvern',
  '/vilkar',
  '/blogg',
]);

const FORCE_LIGHT_PREFIXES = ['/blogg/', '/om/'] as const;

export function isLandingPath(pathname: string): boolean {
  if (FORCE_LIGHT_EXACT.has(pathname)) {
    return true;
  }
  return FORCE_LIGHT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}