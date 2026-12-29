/** Aktiv offentlig base-URL for Shlink (kortlenker). */
export const DEFAULT_SHLINK_BASE_URL = 'https://lenke.folkets-meninger.no';

/** Tidligere domene — eksisterende lenker fortsetter å fungere. */
export const LEGACY_SHLINK_BASE_URL = 'https://lenke.heyklever.app';

const SHLINK_SHORT_LINK_HOSTNAMES = new Set([
  'lenke.folkets-meninger.no',
  'lenke.heyklever.app',
]);

/** Gjenkjenner Shlink-kortlenker på begge offentlige vertsnavn. */
export function isKnownShlinkShortUrlHost(hostname: string): boolean {
  return SHLINK_SHORT_LINK_HOSTNAMES.has(hostname.trim().toLowerCase());
}

export function isKnownShlinkShortUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    return isKnownShlinkShortUrlHost(new URL(trimmed).hostname);
  } catch {
    return false;
  }
}