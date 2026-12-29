import { normalizeNewsletterItemUrl } from '@/lib/admin/publishing-studio/newsletter-items-raw';

export const WEEKLY_INGEST_BLOG_URLS_MAX = 48;
/** Maks lengde per URL i weekly_sources.blog_urls (tegn etter trim). */
export const WEEKLY_BLOG_URL_MAX_LENGTH = 2048;

export function validateWeeklySourcesBlogUrls(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return 'weekly_sources.blog_urls må være en liste med nettadresser.';
  }
  const blogUrls = (raw as Record<string, unknown>).blog_urls;
  if (blogUrls === undefined) return null;
  if (!Array.isArray(blogUrls)) {
    return 'weekly_sources.blog_urls må være en liste med nettadresser.';
  }
  if (blogUrls.length > WEEKLY_INGEST_BLOG_URLS_MAX) {
    return `weekly_sources.blog_urls kan ha maks ${WEEKLY_INGEST_BLOG_URLS_MAX} nettadresser.`;
  }
  for (const entry of blogUrls) {
    if (typeof entry !== 'string' || !entry.trim()) {
      return 'weekly_sources.blog_urls må bare inneholde strenger med nettadresser.';
    }
    const trimmed = entry.trim();
    if (trimmed.length > WEEKLY_BLOG_URL_MAX_LENGTH) {
      return `weekly_sources.blog_urls kan ha maks ${WEEKLY_BLOG_URL_MAX_LENGTH} tegn per nettadresse.`;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'weekly_sources.blog_urls må være http- eller https-adresser.';
      }
    } catch {
      return 'weekly_sources.blog_urls inneholder en ugyldig nettadresse.';
    }
  }
  return null;
}

export function extractStoredWeeklyBlogUrls(weeklySources: unknown): string[] {
  if (!weeklySources || typeof weeklySources !== 'object' || Array.isArray(weeklySources)) {
    return [];
  }
  const raw = (weeklySources as Record<string, unknown>).blog_urls;
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    if (trimmed.length > WEEKLY_BLOG_URL_MAX_LENGTH) continue;
    out.push(normalizeNewsletterItemUrl(trimmed));
  }
  return out;
}

export function weeklyBlogUrlsIncludeItemUrl(
  blogUrls: string[],
  item: { url: string },
): boolean {
  const normalized = normalizeNewsletterItemUrl(item.url);
  if (!normalized) return false;
  return blogUrls.includes(normalized);
}
