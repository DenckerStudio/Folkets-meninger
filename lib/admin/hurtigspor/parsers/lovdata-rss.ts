import { classifyPrimarySourceText } from '@/lib/admin/hurtigspor/classify';
import { parseFeedItems } from '@/lib/admin/hurtigspor/parsers/xml-text';
import { extractFactsFromSourceText } from '@/lib/admin/hurtigspor/source-facts';
import type { HurtigsporEventKind, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

export const LOVDATA_LT_RSS_URL = 'https://lovdata.no/feed?data=LT&type=RSS';
export const LOVDATA_LTI_RSS_URL = 'https://lovdata.no/feed?data=LTI&type=RSS';
export const LOVDATA_LTII_RSS_URL = 'https://lovdata.no/feed?data=LTII&type=RSS';

export const LOVDATA_RSS_URLS = [LOVDATA_LT_RSS_URL, LOVDATA_LTI_RSS_URL, LOVDATA_LTII_RSS_URL];

/** @deprecated bruk LOVDATA_LT_RSS_URL */
export const LOVDATA_LOVTIDEND_RSS_URL = LOVDATA_LT_RSS_URL;

const LOVDATA_SKIP = /\b(høring|utkast|veiledning)\b/i;

export function classifyLovdataText(title: string, body: string): HurtigsporEventKind | null {
  const combined = `${title}\n${body}`;
  if (LOVDATA_SKIP.test(combined)) return null;
  return classifyPrimarySourceText(title, body);
}

export function parseLovdataRssXml(
  xml: string,
  detectedAtIso: string,
): HurtigsporSourceDocument[] {
  const items = parseFeedItems(xml);
  const out: HurtigsporSourceDocument[] = [];
  for (const item of items) {
    const bodyText = [item.title, item.description].filter(Boolean).join('\n\n');
    const eventKind = classifyLovdataText(item.title, item.description);
    if (!eventKind) continue;
    const facts = extractFactsFromSourceText(bodyText, eventKind);
    out.push({
      schema: 'fm-hurtigspor-source-v1',
      sourceKind: 'lovdata',
      sourceUrl: item.link,
      title: item.title.trim(),
      bodyText: bodyText.trim(),
      publishedAtIso: normalizePubDate(item.pubDate),
      detectedAtIso,
      eventKind,
      facts,
    });
  }
  return out;
}

function normalizePubDate(value: string | null): string | null {
  if (!value) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString();
}