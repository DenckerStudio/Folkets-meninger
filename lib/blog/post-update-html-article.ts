/**
 * Extract visible article text and structured publish dates from HTML (regjeringen, news).
 */

const SCRIPT_STYLE_RE = /<(?:script|style|noscript|iframe)[^>]*>[\s\S]*?<\/(?:script|style|noscript|iframe)>/gi;
const TAG_RE = /<[^>]+>/g;

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function extractVisibleTextFromHtml(html: string): string {
  const withoutBlocks = html.replace(SCRIPT_STYLE_RE, ' ');
  const mainMatch =
    withoutBlocks.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ??
    withoutBlocks.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1] ??
    withoutBlocks.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ??
    withoutBlocks;
  const text = decodeBasicEntities(mainMatch.replace(TAG_RE, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  return text;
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

function parseJsonLdDates(html: string): string[] {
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
        for (const key of ['datePublished', 'dateModified', 'uploadDate']) {
          const value = record[key];
          if (typeof value === 'string' && value.trim()) hits.push(value.trim());
        }
      }
    } catch {
      /* ignore invalid JSON-LD */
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

/** Prefer modified over published when both exist. */
export function extractArticleDateIsoFromHtml(html: string): string | null {
  const candidates = [
    parseMetaContent(html, 'article:modified_time'),
    parseMetaContent(html, 'og:updated_time'),
    parseMetaContent(html, 'article:published_time'),
    parseMetaContent(html, 'og:article:published_time'),
    parseTimeDatetime(html),
    ...parseJsonLdDates(html),
  ].filter((value): value is string => Boolean(value?.trim()));

  for (const raw of candidates) {
    const iso = normalizeToIsoInstant(raw);
    if (iso) return iso;
  }
  return null;
}