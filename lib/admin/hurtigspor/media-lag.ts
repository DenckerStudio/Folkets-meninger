import { parseFeedItems } from '@/lib/admin/hurtigspor/parsers/xml-text';
import type { HurtigsporMediaBenchmark } from '@/lib/admin/hurtigspor/types';

export const VG_RSS_URL = 'https://www.vg.no/rss/feed/?categories=nyheter';
export const NRK_RSS_URL = 'https://www.nrk.no/toppsaker.rss';

const MIN_KEYWORD_MATCHES = 2;
const MIN_TITLE_SIMILARITY = 0.42;

export function matchMediaBenchmarksFromRss(params: {
  titleKeywords: string[];
  sourceTitle: string;
  vgXml?: string;
  nrkXml?: string;
}): HurtigsporMediaBenchmark[] {
  const keys = params.titleKeywords
    .map((k) => k.toLowerCase().trim())
    .filter((k) => k.length >= 4);
  if (keys.length === 0) return [];

  const out: HurtigsporMediaBenchmark[] = [];
  if (params.vgXml) {
    const hit = findBestRssMatch(params.vgXml, keys, params.sourceTitle);
    if (hit) {
      out.push({ outlet: 'VG', title: hit.title, url: hit.link, publishedAtIso: hit.pubDate });
    }
  }
  if (params.nrkXml) {
    const hit = findBestRssMatch(params.nrkXml, keys, params.sourceTitle);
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
    .slice(0, 8);
}

function findBestRssMatch(
  xml: string,
  keys: string[],
  sourceTitle: string,
): { title: string; link: string; pubDate: string | null } | null {
  let best: { title: string; link: string; pubDate: string | null; score: number } | null = null;
  for (const item of parseFeedItems(xml)) {
    const hay = `${item.title} ${item.description}`.toLowerCase();
    const keyHits = keys.filter((k) => hay.includes(k)).length;
    const sim = titleSimilarity(sourceTitle, item.title);
    if (keyHits < MIN_KEYWORD_MATCHES && sim < MIN_TITLE_SIMILARITY) continue;
    const score = keyHits * 2 + sim;
    const t = item.pubDate ? Date.parse(item.pubDate) : Number.NaN;
    const candidate = {
      title: item.title,
      link: item.link,
      pubDate: Number.isFinite(t) ? new Date(t).toISOString() : null,
      score,
    };
    if (!best || candidate.score > best.score) best = candidate;
  }
  return best ? { title: best.title, link: best.link, pubDate: best.pubDate } : null;
}

function titleSimilarity(a: string, b: string): number {
  const ta = tokenSet(a);
  const tb = tokenSet(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  return inter / Math.max(ta.size, tb.size);
}

function tokenSet(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-zæøå0-9\s]/gi, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );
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

export const MEDIA_BENCHMARK_REFRESH_MS = 48 * 60 * 60_000;