/**
 * Extract visible article text, hrefs and structured publish dates from HTML.
 */

import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';

const SCRIPT_STYLE_RE = /<(?:script|style|noscript|iframe)[^>]*>[\s\S]*?<\/(?:script|style|noscript|iframe)>/gi;
const TAG_RE = /<[^>]+>/g;
const NAV_FOOTER_RE = /<(?:nav|footer)[^>]*>[\s\S]*?<\/(?:nav|footer)>/gi;
const HEADER_BLOCK_RE = /<header([^>]*)>([\s\S]*?)<\/header>/gi;
const RELATED_BLOCK_RE =
  /<(?:section|div|ul|aside)[^>]*(?:class|id|data-region)=["'][^"']*(?:related|relatert|les-ogsaa|les-også|les ogsa|mer-om|mer om|recommend|sidebar|similar|widget|andrepublikasjoner|andre-saker|article-list|teaser-list)[^"']*["'][^>]*>[\s\S]*?<\/(?:section|div|ul|aside)>/giu;

function stripTags(fragment: string): string {
  return decodeHtmlEntities(fragment.replace(TAG_RE, ' ')).replace(/\s+/g, ' ').trim();
}

function pickArticleRoot(html: string): string {
  const withoutBlocks = html.replace(SCRIPT_STYLE_RE, ' ');
  return (
    withoutBlocks.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1] ??
    withoutBlocks.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ??
    withoutBlocks.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ??
    withoutBlocks
  );
}

const ARTICLE_HEADER_ATTR_RE =
  /article-header|article__header|story-header|story__header|post-header|entry-header|headline|tittelområde/i;

/** Behold sidetitler (h1/ingress) i article-header; fjern navigasjons-header uten h1. */
export function preserveArticleHeaderBlock(_attrs: string, inner: string): boolean {
  if (/<h1\b/i.test(inner)) return true;
  return ARTICLE_HEADER_ATTR_RE.test(_attrs);
}

export function stripNonArticleBoilerplate(fragment: string): string {
  let out = fragment.replace(NAV_FOOTER_RE, ' ');
  out = out.replace(HEADER_BLOCK_RE, (match, attrs: string, inner: string) =>
    preserveArticleHeaderBlock(attrs, inner) ? match : ' ',
  );
  out = out.replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, ' ');
  return out;
}

export function extractArticleBodyHtml(html: string): string {
  let fragment = pickArticleRoot(html);
  fragment = stripNonArticleBoilerplate(fragment);
  fragment = fragment.replace(RELATED_BLOCK_RE, ' ');
  return fragment;
}

export function extractHrefsFromHtml(fragment: string): string[] {
  const hrefs = new Set<string>();
  for (const match of fragment.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = match[1]?.trim();
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      hrefs.add(decodeHtmlEntities(href));
    }
  }
  return [...hrefs];
}

export type ParsedExternalArticleHtml = {
  primaryBodyHtml: string;
  primaryBodyText: string;
  hrefs: string[];
  fullVisibleText: string;
};

export function parseExternalArticleHtml(html: string): ParsedExternalArticleHtml {
  const primaryBodyHtml = extractArticleBodyHtml(html);
  const hrefs = extractHrefsFromHtml(primaryBodyHtml);
  const primaryBodyText = stripTags(primaryBodyHtml);
  const fullVisibleText = stripTags(pickArticleRoot(html));
  return { primaryBodyHtml, primaryBodyText, hrefs, fullVisibleText };
}

/** Synlig tekst fra hele artikkel (inkl. relatert) — brukes kun til usikkerhets-sjekker. */
export function extractVisibleTextFromHtml(html: string): string {
  return parseExternalArticleHtml(html).primaryBodyText;
}

function parseMetaContent(html: string, property: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const alt = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`,
    'i',
  );
  return re.exec(html)?.[1]?.trim() ?? alt.exec(html)?.[1]?.trim() ?? null;
}

function parseJsonLdPublishedDates(html: string): string[] {
  const hits: string[] = [];
  for (const block of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = block[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        const record = node as Record<string, unknown>;
        for (const key of ['datePublished', 'uploadDate']) {
          const value = record[key];
          if (typeof value === 'string' && value.trim()) hits.push(value.trim());
        }
      }
    } catch {
      /* ignore */
    }
  }
  return hits;
}

function parseTimeDatetime(html: string): string | null {
  const match = html.match(/<time[^>]+datetime=["']([^"']+)["']/i);
  return match?.[1]?.trim() ?? null;
}

function normalizeToIsoInstant(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

/** Foretrekk opprinnelig publisering — ikke redigeringsdato. */
export function extractArticleDateIsoFromHtml(html: string): string | null {
  const candidates = [
    parseMetaContent(html, 'article:published_time'),
    parseMetaContent(html, 'og:article:published_time'),
    parseTimeDatetime(html),
    ...parseJsonLdPublishedDates(html),
    parseMetaContent(html, 'article:modified_time'),
    parseMetaContent(html, 'og:updated_time'),
  ].filter((value): value is string => Boolean(value?.trim()));

  for (const raw of candidates) {
    const iso = normalizeToIsoInstant(raw);
    if (iso) return iso;
  }
  return null;
}

export function extractPrimarySubjectText(html: string): string | null {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (h1) return stripTags(h1);
  const ogTitle = parseMetaContent(html, 'og:title');
  if (ogTitle) return decodeHtmlEntities(ogTitle);
  return null;
}