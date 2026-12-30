import { parseFeedItems } from '@/lib/admin/hurtigspor/parsers/xml-text';
import type { HurtigsporMediaBenchmark } from '@/lib/admin/hurtigspor/types';

export const VG_RSS_URL = 'https://www.vg.no/rss/feed/forsiden/';
export const NRK_RSS_URL = 'https://www.nrk.no/toppsaker.rss';

export function matchMediaBenchmarksFromRss(params: {
  titleKeywords: string[];
  vgXml?: string;
  nrkXml?: string;
}): HurtigsporMediaBenchmark[] {
  const keys = params.titleKeywords
    .map((k) => k.toLowerCase().trim())
    .filter((k) => k.length >= 4);
  if (keys.length === 0) return [];

  const out: HurtigsporMediaBenchmark[] = [];
  if (params.vgXml) {
    const hit = findFirstRssMatch(params.vgXml, keys);
    if (hit) {
      out.push({ outlet: 'VG', title: hit.title, url: hit.link, publishedAtIso: hit.pubDate });
    }
  }
  if (params.nrkXml) {
    const hit = findFirstRssMatch(params.nrkXml, keys);
    if (hit) {
      out.push({ outlet: 'NRK', title: hit.title, url: hit.link, publishedAtIso: hit.pubDate });
    }
  }
  return out;
}

export function titleKeywordsForBenchmark(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-zæøå0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5)
    .slice(0, 6);
}

function findFirstRssMatch(
  xml: string,
  keys: string[],
): { title: string; link: string; pubDate: string | null } | null {
  for (const item of parseFeedItems(xml)) {
    const hay = `${item.title} ${item.description}`.toLowerCase();
    if (keys.some((k) => hay.includes(k))) {
      const t = item.pubDate ? Date.parse(item.pubDate) : Number.NaN;
      return {
        title: item.title,
        link: item.link,
        pubDate: Number.isFinite(t) ? new Date(t).toISOString() : null,
      };
    }
  }
  return null;
}

export function computeLeadLagSeconds(
  detectedAtIso: string,
  benchmarkPublishedAtIso: string | null,
): number | null {
  if (!benchmarkPublishedAtIso) return null;
  const detected = Date.parse(detectedAtIso);
  const pub = Date.parse(benchmarkPublishedAtIso);
  if (!Number.isFinite(detected) || !Number.isFinite(pub)) return null;
  return Math.round((detected - pub) / 1000);
}