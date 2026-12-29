import { escapeNewsletterHtml } from '@/lib/admin/publishing-studio/newsletter-draft-html';
import {
  blogSlugFromNewsletterItem,
  newsletterBodyHtmlContainsBlogSlug,
  normalizeNewsletterItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';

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

export function extractIngestBlogUrls(weeklySources: unknown): string[] {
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

function bodyHtmlContainsNormalizedUrl(bodyHtml: string, url: string): boolean {
  const normalized = normalizeNewsletterItemUrl(url);
  if (!normalized) return false;
  return bodyHtml.includes(normalized) || bodyHtml.includes(`${normalized}/`);
}

export function newsletterBodyHtmlContainsBlogTitle(bodyHtml: string, title: string): boolean {
  const trimmed = title.trim();
  if (!trimmed) return false;
  const escaped = escapeNewsletterHtml(trimmed);
  return (
    bodyHtml.includes(escaped) ||
    bodyHtml.includes(`<strong>${escaped}</strong>`) ||
    bodyHtml.includes(`>${escaped}<`)
  );
}

export function holdingBlogItemAlreadyInWeeklyBody(input: {
  bodyHtml: string;
  item: { id: string; title: string; url: string };
  ingestBlogUrls: string[];
}): boolean {
  const slug = blogSlugFromNewsletterItem(input.item);
  if (slug && newsletterBodyHtmlContainsBlogSlug(input.bodyHtml, slug)) return true;
  const itemUrl = normalizeNewsletterItemUrl(input.item.url);
  if (
    itemUrl &&
    input.ingestBlogUrls.includes(itemUrl) &&
    bodyHtmlContainsNormalizedUrl(input.bodyHtml, itemUrl)
  ) {
    return true;
  }
  if (newsletterBodyHtmlContainsBlogTitle(input.bodyHtml, input.item.title)) return true;
  return false;
}