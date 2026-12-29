import { normalizeNewsletterItemUrl } from '@/lib/admin/publishing-studio/newsletter-items-raw';

export const WEEKLY_INGEST_BLOG_URLS_MAX = 48;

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
    try {
      const parsed = new URL(entry.trim());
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

export function recordBlogItemUrlInWeeklySources(
  weeklySources: unknown,
  itemUrl: string,
): Record<string, unknown> {
  const base =
    weeklySources && typeof weeklySources === 'object' && !Array.isArray(weeklySources)
      ? { ...(weeklySources as Record<string, unknown>) }
      : {};
  const urls = extractStoredWeeklyBlogUrls(base);
  const normalized = normalizeNewsletterItemUrl(itemUrl);
  if (normalized && !urls.includes(normalized)) {
    urls.push(normalized);
  }
  return { ...base, blog_urls: urls };
}