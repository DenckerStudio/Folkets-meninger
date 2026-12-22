/** Hostnames allowed as imgproxy source URLs (aligned with production imgproxy config). */
export const IMGPROXY_ALLOWED_HOSTNAMES = [
  'www.folkets-meninger.no',
  'folkets-meninger.no',
  'supabase.heyklever.app',
  'cms.folkets-meninger.no',
  'data.stortinget.no',
  'upload.wikimedia.org',
] as const;

export function isImgproxyAllowedSourceUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return IMGPROXY_ALLOWED_HOSTNAMES.some((allowed) => host === allowed);
  } catch {
    return false;
  }
}