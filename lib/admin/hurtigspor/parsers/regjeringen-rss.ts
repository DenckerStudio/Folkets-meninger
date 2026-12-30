import { classifyPrimarySourceText } from '@/lib/admin/hurtigspor/classify';
import { parseFeedItems } from '@/lib/admin/hurtigspor/parsers/xml-text';
import { extractFactsFromSourceText } from '@/lib/admin/hurtigspor/source-facts';
import type { HurtigsporEventKind, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

/** Regjeringen.no – alle departementers pressemeldinger. */
export const REGJERINGEN_JD_PRESS_RSS_URL =
  'https://www.regjeringen.no/no/rss/rss/2581966/';

const SKIP_TITLE_RE =
  /^(høring|høringsnotat|innspill|debatt|kommentar|kronikk|mening|statsbudsjett\s+presentasjon)\b/i;

export function classifyRegjeringenPressText(
  title: string,
  body: string,
): HurtigsporEventKind | null {
  if (SKIP_TITLE_RE.test(title.trim())) return null;
  return classifyPrimarySourceText(title, body);
}

export function parseRegjeringenRssXml(
  xml: string,
  detectedAtIso: string,
): Array<{ link: string; title: string; pubDate: string | null }> {
  const items = parseFeedItems(xml);
  return items.map((item) => ({
    link: item.link,
    title: item.title,
    pubDate: normalizePubDate(item.pubDate),
  }));
}

export function buildRegjeringenSourceDocument(input: {
  title: string;
  sourceUrl: string;
  bodyText: string;
  publishedAtIso: string | null;
  detectedAtIso: string;
  eventKind: HurtigsporEventKind;
}): HurtigsporSourceDocument {
  const facts = extractFactsFromSourceText(input.bodyText, input.eventKind);
  return {
    schema: 'fm-hurtigspor-source-v1',
    sourceKind: 'regjeringen_rss',
    sourceUrl: input.sourceUrl,
    title: input.title.trim(),
    bodyText: input.bodyText.trim(),
    publishedAtIso: input.publishedAtIso,
    detectedAtIso: input.detectedAtIso,
    eventKind: input.eventKind,
    facts,
  };
}

export function htmlToPlainArticleText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped;
}

function normalizePubDate(value: string | null): string | null {
  if (!value) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString();
}